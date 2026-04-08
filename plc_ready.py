import os
import time
import socket
import datetime
import requests
import logging
import threading

logging.basicConfig(
    filename='plc_ready.log',
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)

PLC_IP = os.getenv('PLC_IP', '192.168.3.60')
PLC_PORT = int(os.getenv('PLC_PORT', '502'))
BACKEND_HEALTH = os.getenv('BACKEND_HEALTH', 'http://127.0.0.1:3001/api/health')
BACKEND_API_INVENTARIO = os.getenv('BACKEND_API_INVENTARIO', 'http://127.0.0.1:3001/api/inventario')
IMPRESORA_IP = os.getenv('IMPRESORA_IP', '192.168.1.4')
IMPRESORA_PUERTO = int(os.getenv('IMPRESORA_PUERTO', '9100'))


def check_plc():
    try:
        with socket.create_connection((PLC_IP, PLC_PORT), timeout=3):
            logging.info('PLC accesible: %s:%s', PLC_IP, PLC_PORT)
            return True
    except Exception as e:
        logging.error('PLC no accesible: %s', e)
        return False


def check_backend():
    try:
        r = requests.get(BACKEND_HEALTH, timeout=3)
        ok = r.status_code == 200 and r.json().get('success')
        logging.info('Backend ready: %s', ok)
        return ok
    except Exception as e:
        logging.error('Backend error: %s', e)
        return False


BACKEND_PRINT = os.getenv('BACKEND_PRINT', 'http://127.0.0.1:3001/api/print/print')

def imprimir_zebra(registro):
    try:
        url = BACKEND_PRINT
        data = {'id': registro.get('id')}
        headers = {'Content-Type': 'application/json'}
        r = requests.post(url, json=data, headers=headers, timeout=5)
        
        if r.status_code == 200 and r.json().get('success'):
            logging.info('Etiqueta enviada a imprimir desde backend exitosamente')
            print("Etiqueta mandada a imprimir al backend.")
        else:
            logging.error('Error del backend al imprimir: %s', r.text)
            print(f"Error desde el backend: {r.text}")
    except Exception as e:
        logging.error('Error al contactar con backend de impresión: %s', e)
        print(f"Error al conectar con la API de impresión: {e}")


def seleccionar_y_imprimir():
    try:
        r = requests.get(BACKEND_API_INVENTARIO, timeout=5)
        if r.status_code == 200 and r.json().get('success'):
            registros = r.json().get('data', [])[:10]
            
            if not registros:
                print("No hay registros disponibles en el backend.")
                return

            print("\nRegistros disponibles para imprimir:")
            for idx, reg in enumerate(registros, start=1):
                fecha_str = reg.get('fechaHora', 'Desconocida')
                try:
                    if 'T' in fecha_str:
                        dt = datetime.datetime.fromisoformat(fecha_str.replace('Z', '+00:00'))
                        fecha_str = dt.strftime('%d/%m/%Y %H:%M:%S')
                except:
                    pass
                print(f"{idx}. Caja: {reg.get('numCaja')} - Tarima: {reg.get('numTarima')} - Marca: {reg.get('marca')} - Peso: {reg.get('pesoKg')} - Caseta: {reg.get('numCaseta')} - Fecha: {fecha_str}")

            try:
                seleccion = int(input("\nSeleccione el número del registro que desea imprimir: "))
                
                if 1 <= seleccion <= len(registros):
                    registro_seleccionado = registros[seleccion - 1]
                    print(f"\nImprimiendo registro seleccionado...")
                    imprimir_zebra(registro_seleccionado)
                else:
                    print("Selección inválida.")
            except ValueError:
                print("Entrada inválida. Debe ser un número.")
        else:
            print("No se pudo obtener el inventario del backend.")
    except Exception as e:
        print(f"Error al seleccionar o imprimir los registros: {e}")
        logging.error(f"Error al seleccionar o imprimir: {e}")


def input_thread():
    while True:
        try:
            user_input = input("\n¿Desea imprimir un registro? (s/n): ")
            if user_input.lower() == "s":
                seleccionar_y_imprimir()
        except EOFError:
            pass
        time.sleep(1)


def main():
    print('Iniciando plc_ready...')
    
    # Hilo para entrada de usuario, sin bloquear ejecución principal
    thread = threading.Thread(target=input_thread, daemon=True)
    thread.start()

    while True:
        plc = check_plc()
        backend = check_backend()
        # Se elimina el print para no interrrumpir la consola del usuario
        time.sleep(5)


if __name__ == '__main__':
    main()
