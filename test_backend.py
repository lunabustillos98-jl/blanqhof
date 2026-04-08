import requests
r = requests.get('http://localhost:3000/api/inventario')
print('Status:', r.status_code)
print('Content:', r.text[:500])