# 压力测试：天火 + 大量实体 + 8 倍速下帧率保持
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
# ES Modules 需经 HTTP 加载（file:// 下浏览器会因 CORS 拦截模块请求）
_httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE))
_httpd.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=_httpd.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/index.html" % _httpd.server_address[1]
errors = []

def click_tool(page, id):
    # 若主工具栏隐藏了该工具（收进「更多」浮层），先展开浮层再点
    if page.locator('button[data-tool="%s"]:visible' % id).count() == 0:
        page.locator('#more-btn:visible').click()
        page.wait_for_timeout(120)
    page.click('button[data-tool="%s"]:visible' % id)



with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        headless=True,
    )
    page = browser.new_page(viewport={"width": 1280, "height": 760})
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(URL)
    page.wait_for_timeout(1200)

    # 找陆地
    land = page.evaluate("""() => {
        const S = window.__S, c = S.cam, dpr = cv.width / cv.clientWidth;
        const rect = cv.getBoundingClientRect();
        const w = S.w, lo = Math.floor(w * 0.2), hi = Math.floor(w * 0.8);
        for (let y = lo; y < hi; y += 10) for (let x = lo; x < hi; x += 10) {
            const t = S.tiles[y * w + x];
            if (t === 3) return { x: (x+0.5-c.x)*c.zoom + cv.clientWidth/2/dpr + rect.left,
                                   y: (y+0.5-c.y)*c.zoom + cv.clientHeight/2/dpr + rect.top };
        }
        return null;
    }""")

    # 画大范围森林（提供燃料）
    click_tool(page, 'forest')
    for dx in range(-40, 41, 14):
        for dy in range(-30, 31, 14):
            page.mouse.move(land["x"] + dx, land["y"] + dy)
            page.mouse.down(); page.mouse.up()
            page.wait_for_timeout(30)

    # 放 60 只羊
    click_tool(page, 'sheep')
    for i in range(30):
        page.mouse.move(land["x"] - 80 + (i % 10) * 16, land["y"] - 40 + (i // 10) * 24)
        page.mouse.down(); page.mouse.up()
        page.wait_for_timeout(30)

    # 8 倍速 + 天火大面积点燃
    page.evaluate("""() => { window.__S.speed = 8; }""")
    click_tool(page, 'fire')
    for i in range(12):
        page.mouse.move(land["x"] - 60 + (i % 4) * 40, land["y"] - 30 + (i // 4) * 30)
        page.mouse.down(); page.mouse.up()
        page.wait_for_timeout(120)

    # 观察 8 秒帧率与火焰数
    samples = []
    for i in range(8):
        page.wait_for_timeout(1000)
        s = page.evaluate("""() => ({ fps: window.__S.fps, fires: window.__S.fires.size,
            pop: window.__S.entities.filter(e=>e.type==='creature').length,
            dirts: window.__S.tiles.filter(t=>t===8).length })""")
        samples.append(s)
        print(s)
    minfps = min(s["fps"] for s in samples)
    maxfires = max(s["fires"] for s in samples)
    print("\nmin fps=%d, max fires=%d, 无JS错误=%d" % (minfps, maxfires, len(errors)))
    ok = minfps > 20 and len(errors) == 0
    print("RESULT:", "PASS" if ok else "FAIL")
    browser.close()
    sys.exit(0 if ok else 1)
