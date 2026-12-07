import sys
import httpx

if len(sys.argv) < 2:
    print('Uso: python test_me.py TU_TOKEN_AQUI')
    sys.exit(1)

token = sys.argv[1]
headers = {'Authorization': f'Bearer {token}'}

try:
    r = httpx.get('http://127.0.0.1:8000/auth/me', headers=headers, proxies=None)
    print(f'Status: {r.status_code}')
    print('Response:', r.json())
except Exception as e:
    print(f'Error: {e}')
