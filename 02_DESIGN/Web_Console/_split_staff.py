#!/usr/bin/env python3
# Split staff_console.html into 4 standalone per-persona consoles.
import re, os, sys

SRC = "staff_console.html"
PERSONAS = [
    ("designer",   "staff_designer_console.html",   "Designer / Pre-Press",    "Staff Designer Console"),
    ("accountant", "staff_accountant_console.html", "Accountant / Billing",    "Staff Accountant Console"),
    ("dataclerk",  "staff_dataclerk_console.html",  "Data Clerk",              "Staff Data Clerk Console"),
    ("operator",   "staff_operator_console.html",   "Machine Operator",        "Staff Operator Console"),
]

src = open(SRC, encoding="utf-8").read()

def split_for(key, fname, chip, title):
    s = src
    n = len(s)

    # 1) Fix initial persona in STF_state
    s = s.replace("var STF_state = {\n    persona: 'designer',",
                  "var STF_state = {\n    persona: '%s'," % key, 1)

    # 2) Remove the persona switcher panel wrap from the shell.
    #    Keep the inner chips container (buildNav writes into it) but hide the wrap.
    #    Simplest: neutralize the wrap by removing the header block; find the wrap div.
    #    We replace the switcher wrap opening so it renders nothing visible.
    s = s.replace('<div class="stf-switcher" id="STF_switcherWrap">',
                  '<div class="stf-switcher" id="STF_switcherWrap" style="display:none">')

    # 3) Remove switch-persona buttons written by buildNav (per-persona list) -> static label.
    s = s.replace(
        "document.getElementById('STF_switcher').innerHTML = STF_order.map(function (k) {\n"
        "      var o = STF_personas[k];\n"
        "      return '<button class=\"stf-persona-btn' + (k === p.key ? ' active' : '') + '\" data-act=\"switch-persona\" data-p=\"' + k + '\" aria-pressed=\"' + (k === p.key) + '\" title=\"View as ' + STF_esc(o.name) + '\">' +\n"
        "        '<span class=\"p-ico\">' + ic(o.icon) + '</span><span class=\"p-txt\"><span class=\"p-name\">' + STF_esc(o.name) + '</span><span class=\"p-scope\">' + STF_esc(o.scope) + '</span></span></button>';\n"
        "    }).join('');",
        "document.getElementById('STF_switcher').innerHTML =\n"
        "      '<div class=\"stf-persona-btn active\"><span class=\"p-ico\">' + ic(p.icon) + '</span><span class=\"p-txt\"><span class=\"p-name\">' + STF_esc(p.name) + '</span><span class=\"p-scope\">' + STF_esc(p.scope) + '</span></span></div>';",
        1)

    # 4) Neutralize the scopeCard "switch to" lock buttons -> static note (no switching in a standalone console).
    s = s.replace(
        "'<button class=\"stf-ico-btn\" data-act=\"switch-persona\" data-p=\"' + k + '\" title=\"Switch to ' + STF_esc(o.short) + '\" aria-label=\"Switch to ' + STF_esc(o.name) + '\">' + ic('lock') + '</button>' +",
        "'<span class=\"hint\" title=\"Separate console — switch via the Staff hub\">' + ic('lock') + '</span>' +",
        1)

    # 5) Guard: any residual switch-persona action becomes a no-op with a toast.
    s = re.sub(
        r"'switch-persona':\s*function\s*\([^)]*\)\s*\{.*?\},",
        "'switch-persona': function () { W_toast('Ye ek dedicated console hai — persona switch Staff hub se karein'); },",
        s, flags=re.S)

    # 6) Set <title>
    s = re.sub(r"<title>.*?</title>", "<title>%s</title>" % title, s, count=1)

    # 7) brand-sub gets overwritten by buildNav via p.chipLabel already; ensure chip maps to this persona.
    #    (STF_order index is used for the STF<n> chip label — make this persona index 1 for a clean label.)
    s = s.replace("var STF_order = ['designer', 'accountant', 'dataclerk', 'operator'];",
                  "var STF_order = ['%s'];" % key, 1)

    open(fname, "w", encoding="utf-8").write(s)
    return n, len(s)

print("source lines:", src.count("\n") + 1)
for key, fname, chip, title in PERSONAS:
    a, b = split_for(key, fname, chip, title)
    print("wrote %-32s %7d -> %7d bytes" % (fname, a, b))
print("done")