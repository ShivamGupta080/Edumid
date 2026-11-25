import io, os, subprocess, sys

BASE = r"D:\EDUMID\02_DESIGN\Web_Console"
BUILD = os.path.join(BASE, "_build")

def read(p):
    with io.open(p, "r", encoding="utf-8") as f:
        return f.read()

css = read(os.path.join(BASE, "assets", "console.css"))
js  = read(os.path.join(BASE, "assets", "console.js"))
extras = read(os.path.join(BUILD, "vn_extras.css"))
role = read(os.path.join(BUILD, "vn_role.js"))
tpl = read(os.path.join(BUILD, "template.html"))

# icon placeholders used inside the static modal HTML
ICON_PLACEHOLDERS = {
    "__IC_CHECK__": "check",
    "__IC_PLUS__": "plus",
    "__IC_SEND__": "send",
    "__IC_PRINTER__": "printer",
}
def icon_svg(name):
    m = {"check": '<path d="M20 6 9 17l-5-5"/>',
         "plus": '<path d="M5 12h14"/><path d="M12 5v14"/>',
         "send": '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
         "printer": '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'}
    return ('<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + m[name] + '</svg>')

for tok, name in ICON_PLACEHOLDERS.items():
    tpl = tpl.replace(tok, icon_svg(name))

out = tpl.replace("/*__CONSOLE_CSS__*/", css + "\n" + extras, 1)
out = out.replace("/*__CONSOLE_JS__*/", js, 1)
out = out.replace("/*__ROLE_JS__*/", role, 1)

dest = os.path.join(BASE, "vendor_console.html")
with io.open(dest, "w", encoding="utf-8") as f:
    f.write(out)

# ---- node --check on ALL <script> blocks joined ----
import re
blocks = re.findall(r"<script>(.*?)</script>", out, re.S)
print("script blocks:", len(blocks))
joined = "\n;\n".join(blocks)
probe = os.path.join(BUILD, "_joined.js")
with io.open(probe, "w", encoding="utf-8") as f:
    f.write(joined)
r = subprocess.run(["node", "--check", probe], capture_output=True, text=True)
print("node --check exit:", r.returncode)
if r.stdout: print("stdout:", r.stdout[:2000])
if r.stderr: print("stderr:", r.stderr[:2000])
print("bytes written:", len(out), "->", dest)
