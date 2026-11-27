import io, os, subprocess, re

BASE = r"D:\EDUMID\02_DESIGN\Web_Console"
BUILD = os.path.join(BASE, "_build")

def read(p):
    with io.open(p, "r", encoding="utf-8") as f:
        return f.read()

css = read(os.path.join(BASE, "assets", "console.css"))
js = read(os.path.join(BASE, "assets", "console.js"))
extras = read(os.path.join(BUILD, "pm_extras.css"))
role = "\n".join(read(os.path.join(BUILD, f)) for f in ("pm_role_a.js", "pm_role_b.js", "pm_role_c.js"))
tpl = read(os.path.join(BUILD, "pm_template.html"))

out = tpl.replace("/*__CONSOLE_CSS__*/", css + "\n" + extras, 1)
out = out.replace("/*__CONSOLE_JS__*/", js, 1)
out = out.replace("/*__ROLE_JS__*/", role, 1)

dest = os.path.join(BASE, "production_manager_console.html")
with io.open(dest, "w", encoding="utf-8") as f:
    f.write(out)

blocks = re.findall(r"<script>(.*?)</script>", out, re.S)
print("script blocks:", len(blocks))
joined = "\n;\n".join(blocks)
probe = os.path.join(BUILD, "_pm_joined.js")
with io.open(probe, "w", encoding="utf-8") as f:
    f.write(joined)
r = subprocess.run(["node", "--check", probe], capture_output=True, text=True)
print("node --check exit:", r.returncode)
if r.stdout: print("stdout:", r.stdout[:2000])
if r.stderr: print("stderr:", r.stderr[:2000])
print("bytes written:", len(out), "->", dest)
