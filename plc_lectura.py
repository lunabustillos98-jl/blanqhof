import os
import logging
import time
import struct
import socket
from datetime import datetime

import requests

# Trata de usar snap7 si está disponible; si no, usa pymodbus
try:
    import snap7
    import snap7.util
except ImportError:
    snap7 = None

try:
    from pymodbus.client import ModbusTcpClient
except ImportError:
    ModbusTcpClient = None

logging.basicConfig(
    filename='plc_lectura.log',
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)

PLC_IP = os.getenv('PLC_IP', '192.168.3.60')
PLC_PORT = int(os.getenv('PLC_PORT', '502'))
PLC_RACK = int(os.getenv('PLC_RACK', '0'))
PLC_SLOT = int(os.getenv('PLC_SLOT', '1'))
PLC_DB = int(os.getenv('PLC_DB', '1'))
BACKEND_API = os.getenv('BACKEND_API', 'http://127.0.0.1:3001/api/inventario')
IMPRESORA_IP = os.getenv('IMPRESORA_IP', '192.168.1.4')
IMPRESORA_PUERTO = int(os.getenv('IMPRESORA_PUERTO', '9100'))
READ_INTERVAL = float(os.getenv('READ_INTERVAL', '2'))


def leer_snap7():
    if snap7 is None:
        raise RuntimeError('snap7 no disponible')
    plc = snap7.client.Client()
    plc.connect(PLC_IP, PLC_RACK, PLC_SLOT)
    if not plc.get_connected():
        raise RuntimeError('No se pudo conectar al PLC snap7')

    try:
        n1 = plc.read_area(snap7.types.Areas.DB, PLC_DB, 0, 2)
        n2 = plc.read_area(snap7.types.Areas.DB, PLC_DB, 2, 2)
        caseta_raw = plc.read_area(snap7.types.Areas.DB, PLC_DB, 4, 10)
        marca_raw = plc.read_area(snap7.types.Areas.DB, PLC_DB, 14, 20)
        peso_raw = plc.read_area(snap7.types.Areas.DB, PLC_DB, 34, 4)

        num_caja = snap7.util.get_int(n1, 0)
        num_tarima = snap7.util.get_int(n2, 0)
        num_caseta = snap7.util.get_string(caseta_raw, 0).strip('\x00').strip() or 'C1'
        marca = snap7.util.get_string(marca_raw, 0).strip('\x00').strip() or 'MARCA-A'
        peso = snap7.util.get_real(peso_raw, 0)

        return {
            'marca': marca,
            'pesoKg': round(float(peso), 2),
            'numTarima': int(num_tarima),
            'numCaja': int(num_caja),
            'numCaseta': num_caseta
        }
    finally:
        plc.disconnect()


def leer_modbus():
    if ModbusTcpClient is None:
        raise RuntimeError('pymodbus no disponible')
    client = ModbusTcpClient(PLC_IP, port=PLC_PORT)
    if not client.connect():
        raise RuntimeError(f'No se pudo conectar al PLC Modbus {PLC_IP}:{PLC_PORT}')

    try:
        r1 = client.read_holding_registers(0x13EE, count=1)
        r2 = client.read_holding_registers(0x13EF, count=1)
        tarima = client.read_holding_registers(0x13EC, count=1)
        caja = client.read_holding_registers(0x13ED, count=1)
        caseta_regs = client.read_holding_registers(0x13F0, count=10)
        marca_regs = client.read_holding_registers(0x1450, count=12)

        if r1.isError() or r2.isError() or tarima.isError() or caja.isError() or caseta_regs.isError() or marca_regs.isError():
            raise RuntimeError('Error leyendo registros Modbus')

        combined = (r2.registers[0] << 16) | r1.registers[0]
        peso = struct.unpack('<f', struct.pack('<I', combined))[0]

        def regs_to_text(rr):
            text = ''
            for reg in rr.registers:
                text += chr(reg & 0xFF)
                text += chr((reg >> 8) & 0xFF)
            return ''.join([c for c in text if c != '\x00'])

        # Leer contador de cajas (0x3AA7)
        cajas_en_tarima = 0
        cajas_reg = client.read_holding_registers(0x3AA7, count=1)
        if not cajas_reg.isError() and cajas_reg.registers:
            cajas_en_tarima = int(cajas_reg.registers[0])

        # Leer peso total acumulado de la tarima (0x3AA4)
        peso_total_tarima = 0.0
        r_p_t = client.read_holding_registers(0x3AA4, count=2)
        if not r_p_t.isError() and r_p_t.registers:
            # DEBUGGING RAW VALUES
            logging.info(f"DEBUG RAW 3AA4: {r_p_t.registers}")
            combined_p_t = (r_p_t.registers[1] << 16) | r_p_t.registers[0]
            peso_total_tarima = round(float(struct.unpack('<f', struct.pack('<I', combined_p_t))[0]), 2)

        return {
            'marca': regs_to_text(marca_regs).strip() or 'MARCA-A',
            'pesoKg': round(float(peso), 2),
            'numTarima': int(tarima.registers[0]) if tarima.registers else 0,
            'numCaja': int(caja.registers[0]) if caja.registers else 0,
            'numCaseta': regs_to_text(caseta_regs).strip() or 'C1',
            'cajasEnTarima': cajas_en_tarima,
            'pesoTotalTarima': peso_total_tarima
        }
    finally:
        client.close()


def enviar_backend(datos):
    try:
        res = requests.post(BACKEND_API, json=datos, timeout=6)
        if res.status_code == 200:
            data = res.json()
            if data.get('success'):
                if 'Registro omitido' in data.get('message', ''):
                    logging.info('Backend omitió registro (duplicado): %s', datos)
                    return ('OMITTED', None)
                logging.info('Enviado backend: %s. Mensaje: %s', datos, data.get('message', ''))
                return ('SUCCESS', data.get('id'))
        logging.error('Error backend %s %s', res.status_code, res.text)
    except Exception as e:
        logging.error('Error enviar backend: %s', e)
    return ('ERROR', None)


def imprimir_desde_backend(id_registro):
    url = BACKEND_API.replace('/inventario', '/print/print')
    try:
        res = requests.post(url, json={'id': id_registro}, timeout=6)
        if res.status_code == 200:
            logging.info('Impresión enviada desde backend exitosamente.')
        else:
            logging.error('Error al imprimir desde backend: %s', res.text)
    except Exception as e:
        logging.error('Error al solicitar impresión a backend: %s', e)


def leer_plc():
    # Siempre usamos Modbus para tener el mapeo completo de registros del proyecto
    return leer_modbus()


# Diccionario para rastrear el último registro por caseta
ultimo_registro_por_caseta = {}

def main():
    global ultimo_registro
    logging.info('Iniciado plc_lectura')
    while True:
        try:
            datos = leer_plc()
            logging.info('Datos PLC: %s', datos)
            
            peso = datos.get('pesoKg', 0)
            marca = datos.get('marca')
            tarima = datos.get('numTarima')
            caja = datos.get('numCaja')
            caseta = datos.get('numCaseta')

            if peso > 0:
                # Obtener el historial específico de esta caseta
                ultimo_reg = ultimo_registro_por_caseta.get(caseta)
                
                if (not ultimo_reg or 
                    ultimo_reg['marca'] != marca or 
                    ultimo_reg['numTarima'] != tarima or 
                    ultimo_reg['numCaja'] != caja):
                    
                    status, record_id = enviar_backend(datos)
                    if status == 'SUCCESS':
                        if record_id:
                            imprimir_desde_backend(record_id)
                        # Guardamos el estado para evitar re-enviar la misma caja
                        ultimo_registro_por_caseta[caseta] = {
                            'marca': marca,
                            'numTarima': tarima,
                            'numCaja': caja
                        }
                    elif status == 'OMITTED':
                        # Si ya existía hoy, también lo marcamos como último para no re-enviar
                        ultimo_registro_por_caseta[caseta] = {
                            'marca': marca,
                            'numTarima': tarima,
                            'numCaja': caja
                        }
                    # Si es ERROR, se reintenta en el siguiente ciclo
        except Exception as e:
            logging.error('Error en tarea: %s', e)
        time.sleep(READ_INTERVAL)


if __name__ == '__main__':
    print('Iniciando plc_lectura...')
    main()
