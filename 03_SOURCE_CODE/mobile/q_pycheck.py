import importlib
for m in ['websocket', 'websockets', 'aiohttp', 'requests']:
    try:
        importlib.import_module(m)
        print(m, 'OK')
    except Exception as e:
        print(m, 'NO', e.__class__.__name__)
