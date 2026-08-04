# 压力测试：天火 + 大量实体 + 8 倍速下帧率保持
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 项目根
# ES Modules 需经 HTTP 加载（file:// 下浏览器会因 CORS 拦截模块请求）
_httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE))
_httpd.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=_httpd.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/index.html" % _httpd.server_address[1]
errors = []

# 模块 tab 工具栏：工具经「模块 tab → 上方面板」选择
TOOL_GROUP = dict(
    grass='地形', forest='地形', water='地形', deep='地形', sand='地形', stone='地形', snow='地形', lava='地形', dirt='地形',
    human='生物', elf='生物', dwarf='生物', orc='生物', sheep='生物', cow='生物', wolf='生物',
    rabbit='生物', fox='生物', bear='生物', elephant='生物', dragon='生物',
    meteor='灾害', lightning='灾害', tornado='灾害', earthquake='灾害', volcano='灾害', virus='灾害', fire='灾害', rain='灾害',
    heal='神术', erase='神术',
    save='存档', load='存档', new='存档',
)
def click_tool(page, id):
    # 主工具栏可见则直接点；否则展开所属模块的 ⋯ 再点面板里的工具
    vis = page.evaluate("""(id) => [...document.querySelectorAll('#tool-groups [data-tool="'+id+'"]')]
        .some(b => b.offsetParent !== null)""", id)
    if vis:
        page.click('#tool-groups [data-tool="%s"]' % id)
        return
    grp = TOOL_GROUP[id]
    page.click('#tool-groups .group:has(.gtitle:text-is("%s")) .group-more' % grp)
    page.wait_for_timeout(120)
    page.click('#tool-panel [data-tool="%s"]' % id)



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
