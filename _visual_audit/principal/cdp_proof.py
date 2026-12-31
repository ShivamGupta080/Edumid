import asyncio
import json
import time
import base64
import os
ws_url = "ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC"
import websockets

async def main():
    async with websockets.connect(ws_url) as ws:
        # Enable domains
        await ws.send(json.dumps({"id": 1, "method": "Page.enable"}))
        await ws.send(json.dumps({"id": 2, "method": "Runtime.enable"}))
        await ws.send(json.dumps({"id": 3, "method": "Network.setCacheDisabled", "params": {"cacheDisabled": true}}))
        await ws.send(json.dumps({"id": 4, "method": "Emulation.setDeviceMetricsOverride", "params": {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": true}}))
        await asyncio.sleep(2)
        
        # Navigate to app
        await ws.send(json.dumps({"id": 5, "method": "Page.navigate", "params": {"url": "http://127.0.0.1:8184"}}))
        await asyncio.sleep(3)
        
        # Clear storage
        await ws.send(json.dumps({"id": 6, "method": "Page.clearLifecycleData"}))
        await asyncio.sleep(1)
        
        # Login
        await ws.send(json.dumps({"id": 7, "method": "Page.evaluate", "params": {"expression": "window.localStorage.clear(); window.sessionStorage.clear();"}}))
        await asyncio.sleep(500)
        
        # Take screenshot
        await ws.send(json.dumps({"id": 8, "method": "Page.captureScreenshot", "params": {"format": "png"}}))
        # Note: the response data would need to be handled
        
        print("Screenshots would be saved")
        
        # Dark mode
        await ws.send(json.dumps({"id": 9, "method": "Emulation.setEmulatedMedia", "params": {"prefersColorScheme": "dark"}}))
        await asyncio.sleep(500)
        
        # Another screenshot in dark mode
        await ws.send(json.dumps({"id": 10, "method": "Page.captureScreenshot", "params": {"format": "png"}}))
        
        print("Done")

asyncio.run(main())
