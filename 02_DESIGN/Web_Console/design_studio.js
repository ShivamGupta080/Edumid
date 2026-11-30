/* EdumID Reusable Design Studio — mountable module (EdumDS.mount).
   Single source of the studio; the standalone page and every user console mount it
   natively (no iframe / overlay / hyperlink). chrome:true = full studio (sidebar+
   role switcher); chrome:false = studio content only (console drives nav). */
window.EdumDS = (function(){
  var CSS = `
/* ===== console.css (shared design system) — inlined verbatim per DESIGN_SPEC ===== */
:root{--primary:#4F5BD5;--on-primary:#FFFFFF;--primary-container:#E2E7FF;--on-primary-container:#00105C;--secondary:#5B5D72;--on-secondary:#FFFFFF;--secondary-container:#E0E0F9;--on-secondary-container:#191A2C;--tertiary:#6B52B5;--tertiary-container:#E8DDFF;--on-tertiary-container:#22005D;--surface:#FBF8FF;--surface-container-lowest:#FFFFFF;--surface-container-low:#F5F2FA;--surface-container:#EFEDF5;--surface-container-high:#E9E7F0;--surface-container-highest:#E3E1EA;--on-surface:#1A1B21;--on-surface-variant:#45464F;--outline:#767780;--outline-variant:#C6C6D0;--inverse-surface:#2F3036;--inverse-on-surface:#F1F0F7;--scrim:rgba(0,0,0,.42);--success:#1E8E5A;--success-container:#CFF2E1;--warn:#9A6400;--warn-container:#FFE9C2;--danger:#B3261E;--danger-container:#FCD9D6;--info:#0B6BCB;--info-container:#D3E4FF;--r-sm:8px;--r-md:12px;--r-lg:16px;--r-xl:24px;--elev-1:0 1px 2px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.04);--elev-2:0 2px 6px rgba(0,0,0,.08),0 4px 12px rgba(0,0,0,.06);--elev-3:0 8px 24px rgba(0,0,0,.12);--sidebar-w:256px;--rail-w:76px;--topbar-h:64px;--gutter:24px;--font:'Inter','Segoe UI',Roboto,system-ui,-apple-system,sans-serif;--mono:'JetBrains Mono','Consolas',ui-monospace,monospace}
[data-theme="dark"]{--primary:#BAC3FF;--on-primary:#232D6F;--primary-container:#36439C;--on-primary-container:#E2E7FF;--secondary:#C4C5DD;--on-secondary:#2C2D42;--secondary-container:#43465C;--on-secondary-container:#E0E0F9;--tertiary:#D1BCFF;--tertiary-container:#4F2E96;--on-tertiary-container:#E8DDFF;--surface:#121318;--surface-container-lowest:#0C0D11;--surface-container-low:#1A1B21;--surface-container:#1E1F26;--surface-container-high:#292A31;--surface-container-highest:#34353D;--on-surface:#E4E1EA;--on-surface-variant:#C6C6D0;--outline:#90909A;--outline-variant:#45464F;--inverse-surface:#E4E1EA;--inverse-on-surface:#2F3036;--scrim:rgba(0,0,0,.6);--success:#7FD6A8;--success-container:#0F4D31;--warn:#F0C173;--warn-container:#5C3D00;--danger:#F2B8B5;--danger-container:#5C1A16;--info:#A8C8FF;--info-container:#0B3D7A;--elev-1:0 1px 2px rgba(0,0,0,.4);--elev-2:0 2px 8px rgba(0,0,0,.5);--elev-3:0 8px 28px rgba(0,0,0,.6)}
*,*::before,*::after{box-sizing:border-box}*{margin:0;padding:0}html{-webkit-text-size-adjust:100%}body{font-family:var(--font);background:var(--surface);color:var(--on-surface);line-height:1.5;-webkit-font-smoothing:antialiased;min-height:100vh}img,svg{display:block;max-width:100%}button,input,select,textarea{font:inherit;color:inherit}a{color:var(--primary);text-decoration:none}a:hover{text-decoration:underline}ul,ol{list-style:none}:focus-visible{outline:3px solid var(--primary);outline-offset:2px;border-radius:4px}.num,td.num,.kpi-value,.metric,.amount{font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.app{display:grid;grid-template-columns:var(--sidebar-w) minmax(0,1fr);grid-template-rows:var(--topbar-h) minmax(0,1fr);min-height:100vh}.app.rail{grid-template-columns:var(--rail-w) minmax(0,1fr)}
.sidebar{grid-column:1;grid-row:1/span 2;background:var(--surface-container-low);border-right:1px solid var(--outline-variant);display:flex;flex-direction:column;overflow:hidden;transition:width .22s cubic-bezier(.4,0,.2,1)}
.brand{display:flex;align-items:center;gap:12px;padding:18px 20px;min-height:var(--topbar-h);border-bottom:1px solid var(--outline-variant);flex:0 0 auto}.brand-mark{width:36px;height:36px;border-radius:10px;background:var(--primary);color:var(--on-primary);display:grid;place-items:center;font-weight:800;font-size:15px;flex:0 0 auto;letter-spacing:-.5px}.brand-text{min-width:0}.brand-name{font-weight:700;font-size:16px;letter-spacing:-.2px;white-space:nowrap}.brand-sub{font-size:11px;color:var(--on-surface-variant);white-space:nowrap}.app.rail .brand-text,.app.rail .nav-label,.app.rail .nav-group-title,.app.rail .nav-badge,.app.rail .sidebar-foot-text{display:none}.app.rail .nav-item{justify-content:center}.app.rail .brand{justify-content:center;padding:18px 0}
.nav-scroll{flex:1 1 auto;overflow-y:auto;overflow-x:hidden;padding:12px 12px 16px;min-height:0}.nav-group-title{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--on-surface-variant);padding:16px 12px 6px}.nav-item{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;min-height:44px;border:0;border-radius:var(--r-md);background:transparent;color:var(--on-surface-variant);cursor:pointer;font-size:14px;font-weight:500;text-align:left;transition:background .15s,color .15s}.nav-item:hover{background:var(--surface-container-high);color:var(--on-surface)}.nav-item.active{background:var(--secondary-container);color:var(--on-secondary-container);font-weight:600}.nav-item svg{width:20px;height:20px;flex:0 0 auto}.nav-label{flex:1 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nav-badge{font-size:11px;font-weight:700;min-width:22px;height:20px;padding:0 7px;border-radius:999px;background:var(--primary);color:var(--on-primary);display:inline-grid;place-items:center}
.sidebar-foot{flex:0 0 auto;border-top:1px solid var(--outline-variant);padding:14px 16px;display:flex;align-items:center;gap:10px}.sidebar-foot .avatar{width:34px;height:34px}.sidebar-foot-text{min-width:0}.sidebar-foot-name{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sidebar-foot-role{font-size:11px;color:var(--on-surface-variant);white-space:nowrap}
.topbar{grid-column:2;min-width:0;grid-row:1;height:var(--topbar-h);background:var(--surface);border-bottom:1px solid var(--outline-variant);display:flex;align-items:center;gap:14px;padding:0 var(--gutter);position:sticky;top:0;z-index:30}.icon-btn{width:44px;height:44px;border-radius:var(--r-md);border:0;background:transparent;color:var(--on-surface-variant);display:grid;place-items:center;cursor:pointer;flex:0 0 auto}.icon-btn:hover{background:var(--surface-container-high);color:var(--on-surface)}.icon-btn svg{width:22px;height:22px}.page-title{font-size:18px;font-weight:650;letter-spacing:-.2px;white-space:nowrap}.topbar-actions{margin-left:auto;display:flex;align-items:center;gap:6px}
.content{grid-column:2;min-width:0;grid-row:2;padding:var(--gutter);overflow-x:hidden}.page-head{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 16px;margin-bottom:20px}.page-head h1{font-size:26px;font-weight:700;letter-spacing:-.4px}.page-head p{color:var(--on-surface-variant);font-size:14px;margin-top:4px}.page-head .head-actions{margin-left:auto;display:flex;gap:10px;flex-wrap:wrap}
.rd-flow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:14px 16px;background:var(--surface-container-high);border:1px solid var(--outline-variant);border-radius:var(--r-lg);margin-bottom:20px}
.rd-flow-node{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:var(--r-md);border:0;background:transparent;color:var(--on-surface-variant);font-size:12.5px;font-weight:600;cursor:pointer}
.rd-flow-node .rd-flow-dot{width:22px;height:22px;border-radius:999px;background:var(--surface-container);color:var(--on-surface-variant);display:grid;place-items:center;font-size:11px;font-weight:700}
.rd-flow-node.done .rd-flow-dot{background:var(--primary);color:var(--on-primary)}
.rd-flow-node.cur{background:var(--secondary-container);color:var(--on-secondary-container)}
.rd-flow-node.cur .rd-flow-dot{background:var(--primary);color:var(--on-primary)}
.rd-flow-nav{margin-left:auto;display:flex;align-items:center;gap:10px}
.rd-flow-pos{font-size:12px;color:var(--on-surface-variant);font-weight:600}
.rd-flow-role{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--primary);padding:6px 10px;background:var(--primary-container);border-radius:var(--r-md);margin-right:4px}
.rd-roles{display:flex;align-items:center;gap:4px;background:var(--surface-container-high);border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:3px}
.rd-role{border:0;background:transparent;color:var(--on-surface-variant);font-size:12px;font-weight:600;padding:7px 12px;border-radius:var(--r-md);cursor:pointer;white-space:nowrap}
.rd-role.on{background:var(--primary);color:var(--on-primary)}
.rd-drill{cursor:pointer;transition:background .15s}
.rd-drill:hover{background:var(--surface-container-high)}
.rd-drawer-ovl{position:fixed;inset:0;background:var(--scrim);opacity:0;pointer-events:none;transition:opacity .22s;z-index:100}
.rd-drawer-ovl.on{opacity:1;pointer-events:auto}
.rd-drawer{position:fixed;top:0;right:0;bottom:0;width:min(460px,92vw);background:var(--surface);border-left:1px solid var(--outline-variant);box-shadow:var(--elev-3);transform:translateX(100%);transition:transform .24s cubic-bezier(.4,0,.2,1);z-index:101;display:flex;flex-direction:column}
.rd-drawer.on{transform:translateX(0)}
.rd-drawer-head{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid var(--outline-variant);flex:0 0 auto}
.rd-drawer-head .rd-dtitle{flex:1;min-width:0}
.rd-drawer-head h2{font-size:16px;font-weight:700;letter-spacing:-.2px;margin:0}
.rd-drawer-head p{font-size:12px;color:var(--on-surface-variant);margin:2px 0 0}
.rd-drawer-body{flex:1 1 auto;overflow-y:auto;padding:18px}
.rd-drawer-body .row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid var(--outline-variant);font-size:13px}
.rd-drawer-body .row .k{color:var(--on-surface-variant);font-weight:500}
.rd-drawer-body .row .v{font-weight:600;text-align:right}
.rd-drawer-foot{flex:0 0 auto;padding:14px 18px;border-top:1px solid var(--outline-variant);display:flex;gap:10px;justify-content:flex-end}
.rd-dkv{font-size:12.5px;line-height:1.5;color:var(--on-surface-variant)}
.grid-12{display:grid;grid-template-columns:repeat(12,1fr);gap:var(--gutter)}
.grid-12 > *{min-width:0}
.card{background:var(--surface-container-lowest);border:1px solid var(--outline-variant);border-radius:var(--r-lg);padding:20px;box-shadow:var(--elev-1)}.card-head{display:flex;align-items:center;gap:10px;margin-bottom:16px}.card-title{font-size:15px;font-weight:650;letter-spacing:-.1px}.card-sub{font-size:12px;color:var(--on-surface-variant)}.card-head .card-action{margin-left:auto}.span-3{grid-column:span 3}.span-4{grid-column:span 4}.span-5{grid-column:span 5}.span-6{grid-column:span 6}.span-7{grid-column:span 7}.span-8{grid-column:span 8}.span-12{grid-column:span 12}.grid-12>.kpi:not([class*="span-"]){grid-column:span 2}
.kpi{background:var(--surface-container-lowest);border:1px solid var(--outline-variant);border-radius:var(--r-lg);padding:18px 20px;box-shadow:var(--elev-1);display:flex;flex-direction:column;gap:8px;min-width:0}.kpi-top{display:flex;align-items:center;gap:10px;color:var(--on-surface-variant);font-size:13px;font-weight:500}.kpi-icon{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;flex:0 0 auto;background:var(--primary-container);color:var(--on-primary-container)}.kpi-icon svg{width:19px;height:19px}.kpi-value{font-size:30px;font-weight:750;letter-spacing:-.8px;line-height:1.1}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:42px;padding:0 20px;border-radius:999px;border:1px solid transparent;font-size:14px;font-weight:600;cursor:pointer;transition:background .15s,box-shadow .15s,transform .06s;white-space:nowrap}.btn:active{transform:scale(.98)}.btn-primary{background:var(--primary);color:var(--on-primary)}.btn-primary:hover{box-shadow:var(--elev-2)}.btn-tonal{background:var(--secondary-container);color:var(--on-secondary-container)}.btn-outline{background:transparent;border-color:var(--outline);color:var(--on-surface)}.btn-outline:hover{background:var(--surface-container)}.btn-text{background:transparent;color:var(--primary);padding:0 12px}.btn-danger{background:var(--danger);color:#fff}.btn[disabled],.btn.disabled{background:var(--surface-container-high);color:var(--on-surface-variant);box-shadow:none;cursor:not-allowed;border-color:transparent}.btn svg{width:18px;height:18px}.btn-sm{height:34px;padding:0 14px;font-size:13px}
.chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;font-size:12.5px;font-weight:600;background:var(--surface-container-high);color:var(--on-surface-variant);border:0;cursor:default;white-space:nowrap}.chip .dot{width:7px;height:7px;border-radius:50%;background:currentColor}.chip.success{background:var(--success-container);color:var(--success)}.chip.warn{background:var(--warn-container);color:var(--warn)}.chip.danger{background:var(--danger-container);color:var(--danger)}.chip.info{background:var(--info-container);color:var(--info)}.chip.primary{background:var(--primary-container);color:var(--on-primary-container)}.filter-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.table-wrap{border:1px solid var(--outline-variant);border-radius:var(--r-lg);overflow:auto;background:var(--surface-container-lowest);box-shadow:var(--elev-1)}table.data{width:100%;border-collapse:collapse;font-size:14px;min-width:640px}table.data th{text-align:left;font-size:12px;font-weight:650;letter-spacing:.03em;text-transform:uppercase;color:var(--on-surface-variant);padding:12px 16px;background:var(--surface-container);border-bottom:1px solid var(--outline-variant);white-space:nowrap;position:sticky;top:0;z-index:2}table.data td{padding:13px 16px;border-bottom:1px solid var(--outline-variant);vertical-align:middle}table.data tbody tr:last-child td{border-bottom:0}table.data tbody tr:hover{background:var(--surface-container-low)}table.data .cell-main{font-weight:600;color:var(--on-surface)}table.data .cell-sub{font-size:12px;color:var(--on-surface-variant)}table.data .row-actions{display:flex;gap:4px;justify-content:flex-end}.empty{padding:48px 24px;text-align:center;color:var(--on-surface-variant)}.empty svg{width:44px;height:44px;margin:0 auto 12px;opacity:.5}.empty-title{font-weight:650;color:var(--on-surface);margin-bottom:6px}
.avatar{width:38px;height:38px;border-radius:50%;background:var(--primary-container);color:var(--on-primary-container);display:grid;place-items:center;font-weight:700;font-size:13px;flex:0 0 auto;overflow:hidden}.avatar.lg{width:52px;height:52px;font-size:16px}.avatar.sm{width:28px;height:28px;font-size:11px}
.progress{height:8px;border-radius:999px;background:var(--surface-container-high);overflow:hidden}.progress>span{display:block;height:100%;border-radius:999px;background:var(--primary);transition:width .4s ease}.progress.success>span{background:var(--success)}.progress.warn>span{background:var(--warn)}
.timeline{position:relative;padding-left:26px}.timeline::before{content:'';position:absolute;left:8px;top:4px;bottom:4px;width:2px;background:var(--outline-variant)}.tl-item{position:relative;padding-bottom:18px}.tl-item:last-child{padding-bottom:0}.tl-dot{position:absolute;left:-26px;top:2px;width:18px;height:18px;border-radius:50%;background:var(--surface-container-lowest);border:3px solid var(--primary)}.tl-dot.success{border-color:var(--success)}.tl-dot.warn{border-color:var(--warn)}.tl-dot.danger{border-color:var(--danger)}.tl-title{font-size:14px;font-weight:600}.tl-meta{font-size:12px;color:var(--on-surface-variant)}
.kv{display:grid;grid-template-columns:auto 1fr;gap:10px 20px;align-items:baseline}.kv dt{font-size:13px;color:var(--on-surface-variant)}.kv dd{font-size:14px;font-weight:550;text-align:right}
.modal-scrim{position:fixed;inset:0;background:var(--scrim);z-index:100;display:none;align-items:center;justify-content:center;padding:24px}.modal-scrim.open{display:flex}.modal{background:var(--surface-container-low);border-radius:var(--r-xl);box-shadow:var(--elev-3);width:100%;max-width:600px;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;animation:modalIn .18s cubic-bezier(.2,0,0,1)}@keyframes modalIn{from{opacity:0;transform:translateY(14px) scale(.98)}}.modal-head{padding:22px 24px 8px;display:flex;align-items:flex-start;gap:12px}.modal-title{font-size:19px;font-weight:700;letter-spacing:-.2px}.modal-body{padding:8px 24px 20px;overflow-y:auto}.modal-foot{padding:14px 24px;border-top:1px solid var(--outline-variant);display:flex;gap:10px;justify-content:flex-end;background:var(--surface-container-low)}
.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}.field label{font-size:13px;font-weight:600;color:var(--on-surface-variant)}.field input,.field select,.field textarea{height:46px;border-radius:var(--r-md);border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 14px;font-size:14px;transition:border-color .15s}.field textarea{height:auto;min-height:90px;padding:12px 14px;resize:vertical}.field input:focus,.field select:focus,.field textarea:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px var(--primary-container)}.field .hint{font-size:12px;color:var(--on-surface-variant)}.form-row{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}
.toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(20px);background:var(--inverse-surface);color:var(--inverse-on-surface);padding:14px 20px;border-radius:var(--r-md);font-size:14px;font-weight:500;box-shadow:var(--elev-3);z-index:200;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;max-width:calc(100vw - 48px)}.toast.show{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}
.banner{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:var(--r-md);font-size:13.5px;border:1px solid transparent}.banner svg{width:20px;height:20px;flex:0 0 auto;margin-top:1px}.banner.info{background:var(--info-container);color:var(--info)}.banner.warn{background:var(--warn-container);color:var(--warn)}.banner.danger{background:var(--danger-container);color:var(--danger)}.banner.success{background:var(--success-container);color:var(--success)}.banner strong{display:block;margin-bottom:2px}
.tabs{display:flex;gap:4px;border-bottom:1px solid var(--outline-variant);margin-bottom:20px;overflow-x:auto}.tab{padding:12px 16px;border:0;background:transparent;font-size:14px;font-weight:600;color:var(--on-surface-variant);cursor:pointer;border-bottom:3px solid transparent;white-space:nowrap;margin-bottom:-1px}.tab:hover{color:var(--on-surface)}.tab.active{color:var(--primary);border-bottom-color:var(--primary)}
.segmented{display:inline-flex;background:var(--surface-container);border-radius:999px;padding:4px;gap:2px}.segmented button{border:0;background:transparent;height:34px;padding:0 16px;border-radius:999px;font-size:13px;font-weight:600;color:var(--on-surface-variant);cursor:pointer}.segmented button.active{background:var(--surface-container-lowest);color:var(--on-surface);box-shadow:var(--elev-1)}
@media (max-width:1180px){.app,.app.rail{grid-template-columns:var(--rail-w) minmax(0,1fr)}.app .brand-text,.app .nav-label,.app .nav-group-title,.app .nav-badge,.app .sidebar-foot-text{display:none}.app .nav-item{justify-content:center}.app .brand{justify-content:center;padding:18px 0}.span-3{grid-column:span 6}.span-4{grid-column:span 6}.grid-12>.kpi:not([class*="span-"]){grid-column:span 4}}
@media (max-width:820px){.app,.app.rail{grid-template-columns:minmax(0,1fr)}.sidebar{position:fixed;top:0;left:0;bottom:0;width:var(--sidebar-w);z-index:90;transform:translateX(-100%);transition:transform .24s cubic-bezier(.4,0,.2,1);box-shadow:none}.app.nav-open .sidebar{transform:translateX(0);box-shadow:var(--elev-3)}.app.nav-open::after{content:'';position:fixed;inset:0;background:var(--scrim);z-index:80}.app .brand-text,.app .nav-label,.app .nav-group-title,.app .nav-badge,.app .sidebar-foot-text{display:block}.app .nav-item{justify-content:flex-start}.app .brand{justify-content:flex-start;padding:18px 20px}.topbar{grid-column:1}.content{grid-column:1;padding:18px}.page-title{font-size:16px}.span-3,.span-4,.span-5,.span-6,.span-7,.span-8{grid-column:span 12}.rd-setup-grid .span-5{grid-column:span 5}.rd-setup-grid .span-7{grid-column:span 7}.grid-12>.kpi:not([class*="span-"]){grid-column:span 6}.form-row{grid-template-columns:1fr}.page-head h1{font-size:22px}.grid-12{gap:16px}}
@media (max-width:640px){.rd-setup-grid .span-5,.rd-setup-grid .span-7{grid-column:span 12}}
@media (max-width:480px){.content{padding:14px}.kpi-value{font-size:26px}.card{padding:16px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}

/* ===== RD_ feature styles (this prototype only) ===== */
.rd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
@media (max-width:1180px){.rd-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:820px){.rd-grid{grid-template-columns:1fr}}
.rd-card{border:1px solid var(--outline-variant);border-radius:var(--r-lg);background:var(--surface-container-lowest);box-shadow:var(--elev-1);overflow:hidden;display:flex;flex-direction:column;min-width:0}
.rd-thumb{height:120px;display:grid;place-items:center;border-bottom:1px solid var(--outline-variant);position:relative;background:var(--surface-container-low)}
.rd-card-mock{width:150px;height:95px;border-radius:8px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.18);overflow:hidden;position:relative;font-size:6px;color:#1a1b21;text-align:left}
.rd-mock-band{height:22px;color:#fff;display:flex;align-items:center;padding:0 6px;font-weight:800;font-size:6px;letter-spacing:.4px}
.rd-mock-body{display:flex;gap:5px;padding:5px 6px}
.rd-mock-photo{width:26px;height:32px;border-radius:3px;background:#cbd2e8;flex:0 0 auto}
.rd-mock-lines{flex:1;display:flex;flex-direction:column;gap:3px}.rd-mock-lines i{display:block;height:4px;border-radius:2px;background:#d8dbe6}.rd-mock-lines i.b{background:#9aa2c4}
.rd-mock-qr{position:absolute;right:6px;bottom:6px;width:18px;height:18px;background:repeating-linear-gradient(45deg,#333 0 2px,#fff 2px 4px)}
.rd-body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px}.rd-name{font-weight:650;font-size:14.5px}.rd-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.rd-actions{display:flex;gap:6px;flex-wrap:wrap;padding:0 16px 14px}.rd-actions .btn{height:32px;padding:0 10px;font-size:12px}
.rd-stack{display:flex;flex-direction:column;gap:16px}
.rd-instance{border:1px solid var(--outline-variant);border-radius:var(--r-lg);padding:16px;background:var(--surface-container-lowest)}
.rd-chain{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0 0}
.rd-node{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:var(--r-md);background:var(--surface-container);min-width:0}
.rd-node b{font-size:13px}.rd-node span{font-size:11px;color:var(--on-surface-variant)}
.rd-arrow{color:var(--on-surface-variant);display:grid;place-items:center}
.rd-map{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;padding:10px 4px;border-bottom:1px solid var(--outline-variant)}
.rd-map:last-child{border-bottom:0}.rd-map .m-src{font-weight:600;font-size:13px}.rd-map .m-dst{font-size:11px;color:var(--on-surface-variant)}
.rd-rule{border:1px dashed var(--outline);border-radius:var(--r-md);padding:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.rd-layout-row{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--outline-variant)}
.rd-layout-row:last-child{border-bottom:0}.rd-zone{width:86px;flex:0 0 auto;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--on-surface-variant)}
.rd-steps{display:flex;align-items:center;gap:0;margin:14px 0 2px;flex-wrap:wrap}
.rd-step{display:flex;align-items:center;gap:8px}
.rd-step .dot{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:700;background:var(--surface-container-high);color:var(--on-surface-variant)}
.rd-step.done .dot{background:var(--success);color:#fff}
.rd-step.now .dot{background:var(--primary);color:var(--on-primary)}
.rd-step span{font-size:12px;font-weight:600;color:var(--on-surface-variant);white-space:nowrap}
.rd-step.done span,.rd-step.now span{color:var(--on-surface)}
.rd-step-conn{width:26px;height:2px;background:var(--outline-variant);margin:0 8px}
.rd-step-conn.done{background:var(--success)}
/* ===== upgrade styles (Design Studio VDP v1.0 + Template Gallery + Zero-Mapping) ===== */
.rd-gfilter{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px}
.rd-gfilter .gsearch{flex:1 1 200px;min-width:160px;height:42px;border-radius:999px;border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 16px;font-size:14px}
.rd-gfilter select{height:42px;border-radius:999px;border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 14px;font-size:13px}
.rd-star{position:absolute;top:8px;right:8px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(255,255,255,.92);color:#9a6400;display:grid;place-items:center;cursor:pointer;box-shadow:var(--elev-1);z-index:2}
.rd-star svg{width:16px;height:16px}
.rd-star.on{background:#ffd166;color:#5c3d00}
.rd-rec{display:flex;gap:14px;overflow-x:auto;padding-bottom:4px}
.rd-rec .rec-item{flex:0 0 auto;width:150px;border:1px solid var(--outline-variant);border-radius:var(--r-md);background:var(--surface-container-lowest);overflow:hidden;cursor:pointer;box-shadow:var(--elev-1)}
.rd-rec .rec-item:hover{border-color:var(--primary)}
.rd-rec .rec-thumb{height:64px;display:grid;place-items:center;background:var(--surface-container-low)}
.rd-rec .rec-name{font-size:11.5px;font-weight:600;padding:6px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rd-badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px}
.rd-badge.ok{background:var(--success-container);color:var(--success)}
.rd-badge.warn{background:var(--warn-container);color:var(--warn)}
.rd-badge.bad{background:var(--danger-container);color:var(--danger)}
.rd-reggrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media (max-width:1180px){.rd-reggrid{grid-template-columns:1fr}}
.rd-regcell{border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:12px 14px;background:var(--surface-container-lowest)}
.rd-regcell .rid{font-family:var(--mono);font-size:12px;font-weight:700;color:var(--primary)}
.rd-regcell .rlbl{font-size:13.5px;font-weight:600;margin-top:2px}
.rd-sheet{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;background:var(--surface-container);border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:10px}
.rd-sheet-cell{aspect-ratio:85.6/54;border:1px dashed var(--outline);border-radius:3px;display:grid;place-items:center;font-size:9px;color:var(--on-surface-variant);background:var(--surface-container-lowest)}
.rd-sheet-cell.hot{background:var(--primary-container);color:var(--on-primary-container);border-color:var(--primary)}
.rd-gate{display:flex;flex-direction:column;gap:8px}
.rd-gate .gate-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--outline-variant);border-radius:var(--r-md);background:var(--surface-container-lowest)}
.rd-gate .gate-ic{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;flex:0 0 auto}
.rd-gate .gate-ic.ok{background:var(--success-container);color:var(--success)}
.rd-gate .gate-ic.bad{background:var(--danger-container);color:var(--danger)}
.rd-gate .gate-ic svg{width:16px;height:16px}
.rd-mode{display:flex;gap:10px;flex-wrap:wrap}
.rd-mode .mode{flex:1 1 200px;border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:12px;background:var(--surface-container-lowest);cursor:pointer}
.rd-mode .mode.active{border-color:var(--primary);box-shadow:0 0 0 2px var(--primary-container)}
.rd-mode .mode b{font-size:13.5px}
.rd-mode .mode .mdesc{font-size:12px;color:var(--on-surface-variant);margin-top:2px}
.rd-cr{border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:14px;background:var(--surface-container-lowest);display:flex;flex-direction:column;gap:8px}
.rd-cr .cr-head{display:flex;align-items:center;gap:10px}
.rd-cr .cr-head b{font-size:14px}
.rd-comprow{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--outline-variant)}
.rd-comprow:last-child{border-bottom:0}
.rd-tag{font-family:var(--mono);font-size:11px;background:var(--surface-container-high);border-radius:6px;padding:1px 6px;color:var(--on-surface-variant)}

/* Multi-client gang / bulk print */
.rd-sch-picker{display:flex;flex-wrap:wrap;gap:8px}
.rd-sch{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--outline-variant);border-radius:999px;padding:6px 12px;background:var(--surface-container-lowest);cursor:pointer;font-size:12.5px;user-select:none}
.rd-sch input{accent-color:var(--primary);margin:0}
.rd-sch.on{border-color:var(--primary);background:var(--primary-container);color:var(--on-primary-container)}
.rd-schbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
.rd-gang{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;background:var(--surface-container);border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:10px;margin-bottom:10px}
.rd-gcell{aspect-ratio:85.6/54;border:1px solid var(--outline-variant);border-radius:3px;overflow:hidden;background:var(--surface-container-lowest);position:relative}
.rd-gcell .gb{height:34%;color:#fff;font-size:7px;font-weight:700;display:flex;align-items:center;padding:0 3px;overflow:hidden;white-space:nowrap;letter-spacing:.2px}
.rd-gcell .gn{font-size:6.5px;padding:1px 3px;color:var(--on-surface-variant);overflow:hidden;white-space:nowrap}
.rd-gcell .gbn{position:absolute;right:2px;bottom:1px;font-size:6px;font-family:var(--mono);color:var(--on-surface-variant)}
.rd-psetup{display:flex;flex-direction:column;gap:4px}
.rd-psetup .cfg-label{font-size:11px;font-weight:700;color:var(--on-surface-variant);text-transform:uppercase;letter-spacing:.4px;margin:4px 0 2px}
.rd-psetup .in{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--on-surface-variant)}
.rd-psetup input[type=number],.rd-psetup input[type=text],.rd-psetup select{font:inherit;font-size:12px;padding:3px 6px;border:1px solid var(--outline-variant);border-radius:6px;background:var(--surface-container-lowest);color:var(--on-surface)}
.rd-psetup input[type=number]{width:70px}
.rd-psetup .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.rd-psetup .sub{font-size:11.5px;color:var(--on-surface-variant)}
.rd-psetup .chip.info{font-size:12px}
.rd-psetup .chip.info[data-ps-summary]{white-space:normal;height:auto;line-height:1.5;border-radius:8px;padding:6px 10px;text-align:left}
/* page header / footer strips + cut marks on a gang sheet */
.rd-psheet{position:relative;display:flex;flex-direction:column;gap:6px}
.rd-pstrip{font-size:8px;font-weight:700;color:var(--on-surface-variant);letter-spacing:.3px;white-space:normal;overflow:visible;word-break:break-word}
.rd-pstrip.top{border-bottom:1px dashed var(--outline-variant);padding-bottom:2px}
.rd-pstrip.detail{display:flex;justify-content:flex-start;flex-wrap:wrap;gap:6px;font-size:7px;font-weight:600}
.rd-pstrip.bot{border-top:1px dashed var(--outline-variant);padding-top:2px}
/* long side: portrait sheet = vertical edge → strips left/right (writing-mode vertical) */
.rd-psheet.rd-pt{flex-direction:row;align-items:stretch}
.rd-psheet.rd-pt .rd-pstrip{writing-mode:vertical-rl;transform:rotate(180deg);max-width:16px;white-space:normal;overflow:visible}
.rd-psheet.rd-pt .rd-pstrip.top{border-bottom:0;border-right:1px dashed var(--outline-variant);padding-bottom:0;padding-right:3px;display:flex;flex-direction:column;justify-content:space-between}
.rd-psheet.rd-pt .rd-pstrip.bot{border-top:0;border-left:1px dashed var(--outline-variant);padding-top:0;padding-left:3px;display:flex;flex-direction:column;justify-content:center}
.rd-psheet.rd-pt .rd-pstrip.detail{font-size:6px}
.rd-psheet.rd-pt .rd-pgrid{flex:1 1 auto;min-width:0}
.rd-pmark{position:absolute;width:10px;height:10px;border:0 solid var(--on-surface-variant);pointer-events:none}
.rd-pmark.tl{top:0;left:0;border-top-width:2px;border-left-width:2px}
.rd-pmark.tr{top:0;right:0;border-top-width:2px;border-right-width:2px}
.rd-pmark.bl{bottom:0;left:0;border-bottom-width:2px;border-left-width:2px}
.rd-pmark.br{bottom:0;right:0;border-bottom-width:2px;border-right-width:2px}
.rd-bulk-head{font-size:11px;color:var(--on-surface-variant);margin:0 0 8px;font-weight:600}
.rd-sheetcfg{border:1px dashed var(--outline-variant);border-radius:var(--r-md);padding:12px;margin-top:2px}
.rd-sheetcfg .cfg-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.rd-sheetcfg .cfg-label{font-size:12px;font-weight:600;color:var(--on-surface-variant);min-width:110px}
.rd-sheetcfg .seg{display:flex;gap:6px}
/* type selector segmented control (rd-psetup ke andar) */
.rd-psetup .seg{display:inline-flex;background:var(--surface-container);border-radius:var(--r-pill,999px);padding:3px;gap:2px}
.rd-psetup .segbtn{font-size:12.5px;font-weight:500;color:var(--on-surface-variant);padding:5px 14px;border-radius:var(--r-pill,999px);cursor:pointer;user-select:none;transition:background .15s,color .15s}
.rd-psetup .segbtn:hover{background:var(--surface-container-high)}
.rd-psetup .segbtn.on{background:var(--primary);color:var(--on-primary);font-weight:600}
.rd-sheetcfg .togs{display:flex;gap:14px;flex-wrap:wrap}
.rd-toggle{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;cursor:pointer;color:var(--on-surface);user-select:none}
.rd-toggle input{accent-color:var(--primary);width:14px;height:14px}
.rd-toggle.on{color:var(--primary);font-weight:600}
.rd-cover{border:2px solid var(--outline-variant);display:flex;align-items:center;justify-content:center;min-height:200px;padding:20px}
.rd-cover-in{text-align:center}
.rd-cover .rc-school{font-size:22px;font-weight:800}
.rd-cover .rc-sub{font-size:12px;color:var(--on-surface-variant);margin-top:8px}
.rd-cover .rc-brand{font-size:10px;color:var(--on-surface-variant);margin-top:24px;letter-spacing:.4px}
.rd-hrow{display:block;border:1px solid var(--outline-variant);border-radius:var(--r-md);padding:0;margin-bottom:10px;overflow:hidden;background:var(--surface-container-lowest)}
.rd-hcell{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;font-size:13px;background:var(--surface-container)}
.rd-hcell span{font-size:11px;color:var(--on-surface-variant)}
.rd-hcell2{display:flex;align-items:center;gap:5px;font-size:6.5px;color:var(--on-surface-variant);padding:0 3px;background:var(--surface-container);border-left:4px solid var(--primary)}
.rd-duplex{display:flex;flex-direction:column}
.rd-duplex .rd-side{position:relative;flex:1;border:1px solid var(--outline-variant);overflow:hidden}
.rd-duplex .rd-side .gb{height:34%}
.rd-duplex .rd-slabel{position:absolute;top:0;right:0;font-size:5px;font-weight:700;color:#fff;background:rgba(0,0,0,.55);padding:0 2px;z-index:2}
.rd-duplex .rd-back{background:#eee;border-top:1px dashed var(--outline)}
#rdBulkPrintArea{display:none}
@media print{
  body>*:not(#rdBulkPrintArea){display:none!important}
  #rdBulkPrintArea{display:block!important}
  #rdBulkPrintArea .rd-bulk-head{font-size:9px;color:#333}
  #rdBulkPrintArea .rd-gang{gap:4mm;page-break-after:always;border:0;padding:0}
  #rdBulkPrintArea .rd-gang:last-child{page-break-after:auto}
  .rd-gcell{border:0.3mm solid #999}
}
/* embed mode: hide standalone chrome (sidebar + role switcher) so the studio sits cleanly inside a console */
.rd-embed .sidebar,.rd-embed #rdRoles,.rd-embed .sidebar-foot{display:none}
.rd-embed .app{display:block}
.rd-embed .content{max-width:none;padding:16px 20px 40px}
.rd-embed .topbar{position:sticky}

/* EdumDS console (chrome:false) — hide studio chrome, keep content + flow bar */
.edumds-nochrome .sidebar, .edumds-nochrome #rdRoles, .edumds-nochrome .sidebar-foot, .edumds-nochrome .topbar { display:none !important; }
.edumds-nochrome .app { display:block !important; }
.edumds-nochrome .content { max-width:none !important; padding:24px !important; }
`;
  var cssInjected = false;
  function injectCss(){ if(cssInjected) return; var st=document.createElement('style'); st.id='edumds-css'; st.textContent=CSS; document.head.appendChild(st); cssInjected=true; }
  var RD_root = null;
  function RD_el(id){ return RD_root ? RD_root.querySelector('#'+id) : document.getElementById(id); }

/* ===== console.js (shared) — inlined verbatim ===== */
const ICONS={dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',userPlus:'<path d="M15 19v-1a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',shieldCheck:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',building:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/><path d="M12 14h.01"/>',school:'<path d="M14 22v-4a2 2 0 1 0-4 0v4"/><path d="m18 5-3-3-6 6 3 3"/><path d="m8 9 8 8"/><path d="M3 22h18"/><path d="M6 12 4 14v6"/>',factory:'<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/>',truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',package:'<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',layers:'<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',clipboard:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',fileText:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',receipt:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',creditCard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',barChart:'<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',lineChart:'<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',pieChart:'<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',trendingUp:'<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',trendingDown:'<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',bellOff:'<path d="M8.7 3A6 6 0 0 1 18 8c0 4.5 1.2 6.6 2.2 7.7"/><path d="M6.2 6.2A6 6 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/>',search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',filter:'<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',minus:'<path d="M5 12h14"/>',edit:'<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>',trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',eyeOff:'<path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 11s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',unlock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',settings:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',check:'<path d="M20 6 9 17l-5-5"/>',checkCircle:'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m22 4-10 10-3-3"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',xCircle:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',alertCircle:'<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',calendar:'<rect x="3" y="4" width="16" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',chevronRight:'<path d="m9 18 6-6-6-6"/>',chevronLeft:'<path d="m15 18-6-6 6-6"/>',chevronDown:'<path d="m6 9 6 6 6-6"/>',arrowRight:'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',arrowLeft:'<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>',more:'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',qrCode:'<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="3" height="3"/><rect x="14" y="7" width="3" height="3"/><rect x="7" y="14" width="3" height="3"/><path d="M14 14h1v1"/><path d="M17 17h1v1"/>',printer:'<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',mapPin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',globe:'<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',star:'<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',award:'<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',server:'<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/>',database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',externalLink:'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',slash:'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',pause:'<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',play:'<path d="m6 3 14 9-14 9V3z"/>',stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',undo:'<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6.69 3L3 13"/>',history:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',shoppingCart:'<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',tag:'<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.414 2.414 0 0 0 3.414 0l6.586-6.586a2.414 2.414 0 0 0 0-3.414Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',percent:'<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',messageSquare:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',list:'<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',menu:'<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',zap:'<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',flag:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',bookOpen:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',graduationCap:'<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',briefcase:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',sliders:'<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',save:'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'};
function ic(name,cls){const body=Object.prototype.hasOwnProperty.call(ICONS,name)?ICONS[name]:'';return '<svg class="ic'+(cls?' '+cls:'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';}
(function(){var saved=null;try{saved=localStorage.getItem('edumid-theme');}catch(e){}var sysDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.setAttribute('data-theme',saved||(sysDark?'dark':'light'));
window.W_toggleTheme=function(){var cur=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',cur);try{localStorage.setItem('edumid-theme',cur);}catch(e){}var btns=document.querySelectorAll('[data-act="toggle-theme"]');for(var i=0;i<btns.length;i++)btns[i].innerHTML=ic(cur==='dark'?'sun':'moon');window.W_toast(cur==='dark'?'Dark theme on':'Light theme on');};
window.W_toggleRail=function(){document.querySelector('.app').classList.toggle('rail');};
window.W_toggleNav=function(){document.querySelector('.app').classList.toggle('nav-open');};
window.W_closeNav=function(){document.querySelector('.app').classList.remove('nav-open');};
var _toastTimer=null;window.W_toast=function(msg){var t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t);}t.textContent=msg;t.classList.add('show');if(_toastTimer)clearTimeout(_toastTimer);_toastTimer=setTimeout(function(){t.classList.remove('show');},2600);};
window.W_openModal=function(id){var all=document.querySelectorAll('.modal-scrim');for(var i=0;i<all.length;i++)all[i].classList.remove('open');var m=document.getElementById(id);if(m)m.classList.add('open');};
window.W_closeModal=function(id){if(id){var m=document.getElementById(id);if(m)m.classList.remove('open');}else{var all=document.querySelectorAll('.modal-scrim.open');for(var j=0;j<all.length;j++)all[j].classList.remove('open');}};
})();

/* ---- scoped W_* overrides (toast + modals inside RD_root) ---- */
var _toastTimer2 = null;
window.W_toast = function(msg){ var t = RD_root ? RD_root.querySelector('.toast') : document.querySelector('.toast'); if(!t) return; t.textContent=msg; t.classList.add('show'); clearTimeout(_toastTimer2); _toastTimer2=setTimeout(function(){ t.classList.remove('show'); }, 2600); };
window.W_openModal = function(id){ if(!RD_root) return; var all=RD_root.querySelectorAll('.modal-scrim'); for(var i=0;i<all.length;i++) all[i].classList.remove('open'); var mt=RD_root.querySelector('#'+id); if(mt) mt.classList.add('open'); };
window.W_closeModal = function(id){ if(!RD_root) return; if(id){ var mt=RD_root.querySelector('#'+id); if(mt) mt.classList.remove('open'); } else { var all=RD_root.querySelectorAll('.modal-scrim.open'); for(var j=0;j<all.length;j++) all[j].classList.remove('open'); } };

/* ---- RD logic (scoped to RD_root) ---- */
/* ============================================================================
   RD_ — Reusable Design Library + Project Design Instance + Compatibility Engine
   Vendor context (Main Vendor V-201). Mock data only. Namespaced per app.
   ========================================================================== */
var RD_state = { tab:'mydesigns', role:(function(){ var q=(location.search||'').match(/[?&]role=([a-z]+)/); return q?q[1]:'designer'; })(), embed:(function(){ return /[?&]embed=1/.test(location.search); })(), projectId:null, selDesignId:null, compatFilter:'', q:'', openInst:null };
if(RD_state.embed){ document.body.className=(document.body.className+' rd-embed').trim(); }
/* System-settings approval chain: print reaches PM only when data locked + design approved + payment/credit (user-specified rule) */
var RD_job = { dataLocked:true, designApproved:true, payment:'received', credit:false, note:'Teacher data lock → Principal design select+approve → Payment received ya vendor credit → phir print PM tak.' };
/* VDP Spec v2.0 ch30.1 — official screen IDs (W-01..W-18) + source chapter for governance screens */
var RD_WID = { mydesigns:'W-04 · Create wizard', master:'W-02 · Library', gallery:'W-03 · Template preview', rendercore:'W-05 · Designer workspace', autolayout:'W-17 · Auto Data Builder', registry:'W-11 · Field mapping', projects:'W-01 · Design dashboard', instances:'W-06 · Project instances', compat:'W-06 · Compatibility (ch10)', matrix:'W-06 · Compatibility matrix', rules:'W-12 · Assignment', csv:'W-17 · Zero-mapping CSV', validation:'W-08 · Validation results', auto:'W-17 · Auto Data Builder', print:'W-13 · Print job generator', change:'W-10 · Change request', datamodel:'ch19 · Data model', perms:'ch3 · Permissions', matall:'ch3 · Permission matrix', tickets:'ch22 · Notifications', qa:'ch26 · QA', decisions:'ch28 · Open decisions' };

/* ---------- Field registry (stable IDs + aliases) — M4 ---------- */
var RD_ALIAS = {
  full_name:['full_name','student_name','name'], father_name:['father_name','guardian_name','father'],
  admission_no:['admission_no','adm_no','admission_number','roll_no'], class:['class','class_name'],
  section:['section','section_name'], photo:['photo','student_photo','student_photo_url'],
  blood_group:['blood_group','bloodgroup'], dob:['dob','date_of_birth'],
  school_logo:['school_logo','logo'], qr_token:['qr_token','qr','qrcode']
};
function RD_keyMatch(tKey, pKey){ // exact, then alias (stable-ID based, not label)
  if (tKey === pKey) return true;
  var al = RD_ALIAS[tKey] || [];
  return al.indexOf(pKey) >= 0;
}

/* ---------- Mock: projects + their Form Settings ---------- */
var RD_projects = [
  { id:'PRJ-2201', name:'Annual Student ID Cards 2026-27', school:'ABC Public School', product:'Student ID Card', students:1200, form:{ fields:[
      { key:'full_name', label:'Student Name', type:'text', enabled:true, required:true },
      { key:'father_name', label:"Father's Name", type:'text', enabled:true, required:true },
      { key:'admission_no', label:'Admission No.', type:'text', enabled:true, required:true },
      { key:'class', label:'Class', type:'dropdown', enabled:true, required:true },
      { key:'section', label:'Section', type:'dropdown', enabled:true, required:false },
      { key:'photo', label:'Student Photo', type:'image', enabled:true, required:true },
      { key:'dob', label:'DOB', type:'date', enabled:true, required:false },
      { key:'school_logo', label:'School Logo', type:'image', enabled:true, required:false },
      { key:'qr_token', label:'QR Code', type:'system', enabled:true, required:true },
      { key:'blood_group', label:'Blood Group', type:'text', enabled:false, required:false }
  ] } },
  { id:'PRJ-2202', name:'Staff + Transport Staff Cards', school:'ABC Public School', product:'Staff ID Card', students:640, form:{ fields:[
      { key:'full_name', label:'Staff Name', type:'text', enabled:true, required:true },
      { key:'photo', label:'Staff Photo', type:'image', enabled:true, required:true },
      { key:'admission_no', label:'Staff ID No.', type:'text', enabled:true, required:true },
      { key:'blood_group', label:'Blood Group', type:'text', enabled:true, required:false },
      { key:'qr_token', label:'QR Code', type:'system', enabled:true, required:true }
  ] } }
];

/* Mock: 20 client schools (Layer: multi-client bulk print demo) */
var RD_SCHOOLS = [
  { id:'SCH-01', school:'Green Valley Academy', short:'GVA', designId:'TD-102', design:'Design 1', cards:25, tint:'#4F5BD5' },
  { id:'SCH-02', school:'Sunrise Public School', short:'SPS', designId:'TD-103', design:'Design 2', cards:25, tint:'#00897B' },
  { id:'SCH-03', school:'Little Angels Convent', short:'LAC', designId:'TD-104', design:'Design 3', cards:25, tint:'#7C4DFF' },
  { id:'SCH-04', school:'St. Xavier High School', short:'SXH', designId:'TD-105', design:'Design 4', cards:25, tint:'#E91E63' },
  { id:'SCH-05', school:'Modern Public School', short:'MPS', designId:'TD-106', design:'Design 5', cards:25, tint:'#FF6F00' },
  { id:'SCH-06', school:'Bal Bharati Vidyalaya', short:'BBV', designId:'TD-107', design:'Design 6', cards:25, tint:'#00838F' },
  { id:'SCH-07', school:'Delhi Public Academy', short:'DPA', designId:'TD-108', design:'Design 7', cards:25, tint:'#6D4C41' },
  { id:'SCH-08', school:'Mount Carmel School', short:'MCS', designId:'TD-109', design:'Design 8', cards:25, tint:'#C62828' },
  { id:'SCH-09', school:'Holy Cross Convent', short:'HCC', designId:'TD-110', design:'Design 9', cards:25, tint:'#AD1457' },
  { id:'SCH-10', school:'New Era English School', short:'NES', designId:'TD-111', design:'Design 10', cards:25, tint:'#1565C0' },
  { id:'SCH-11', school:'Kendriya Vidyalaya', short:'KVY', designId:'TD-112', design:'Design 11', cards:25, tint:'#2E7D32' },
  { id:'SCH-12', school:'Ryan International', short:'RYN', designId:'TD-113', design:'Design 12', cards:25, tint:'#5E35B1' },
  { id:'SCH-13', school:'DAV Public School', short:'DAV', designId:'TD-114', design:'Design 13', cards:25, tint:'#EF6C00' },
  { id:'SCH-14', school:'Army Public School', short:'APS', designId:'TD-115', design:'Design 14', cards:25, tint:'#00695C' },
  { id:'SCH-15', school:'Sacred Heart Convent', short:'SHC', designId:'TD-116', design:'Design 15', cards:25, tint:'#283593' },
  { id:'SCH-16', school:'Cambridge International', short:'CBI', designId:'TD-117', design:'Design 16', cards:25, tint:'#B71C1C' },
  { id:'SCH-17', school:'Sanskriti School', short:'SNS', designId:'TD-118', design:'Design 17', cards:25, tint:'#4527A0' },
  { id:'SCH-18', school:'The Heritage School', short:'THS', designId:'TD-119', design:'Design 18', cards:25, tint:'#0277BD' },
  { id:'SCH-19', school:'Oakridge International', short:'ORI', designId:'TD-120', design:'Design 19', cards:25, tint:'#33691E' },
  { id:'SCH-20', school:'Vidya Bharti School', short:'VBS', designId:'TD-121', design:'Design 20', cards:25, tint:'#880E4F' }
];
function RD_schById(id){ return RD_SCHOOLS.filter(function(x){return x.id===id;})[0]; }

/* ---------- Print catalogue: products, card sizes, sheet sizes (mm) ---------- */
var RD_CARDSIZES = [
  { id:'54x86',  label:'54 × 86', w:54,  h:86,  orient:'Portrait'  },
  { id:'58x89',  label:'58 × 89', w:58,  h:89,  orient:'Portrait'  },
  { id:'86x54',  label:'86 × 54', w:86,  h:54,  orient:'Landscape' },
  { id:'89x58',  label:'89 × 58', w:89,  h:58,  orient:'Landscape' }
];
var RD_PRODUCTS = [
  { id:'idcard',    name:'ID Card',        w:86, h:54, note:'card size selectable', qty:500, duplexDesign:true,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['54x86','54 × 86 mm · Portrait'],['58x89','58 × 89 mm · Portrait'],['86x54','86 × 54 mm · Landscape'],['89x58','89 × 58 mm · Landscape']]},
      {k:'type',   label:'Type',         kind:'seg',    opts:[['single','Single side'],['duplex','Duplex (front+back)']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1'],['v2','V2'],['v3','V3']]},
      {k:'finish', label:'Finish',       kind:'select', opts:[['matte','Matte lamination'],['gloss','Gloss lamination']]}
    ] },
  { id:'badge',     name:'Badge',          w:55, h:90, note:'55 × 90 mm',  qty:120,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['55x90','55 × 90 mm'],['60x90','60 × 90 mm']]},
      {k:'type',   label:'Type',         kind:'seg',    opts:[['single','Single side']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1'],['v2','V2']]}
    ] },
  { id:'sticker',   name:'Sticker',        w:50, h:50, note:'50 × 50 mm',  qty:350,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['50x50','50 × 50 mm'],['60x60','60 × 60 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'trophy',    name:'Trophy / Award', w:80, h:120, note:'80 × 120 mm', qty:45,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['80x120','80 × 120 mm'],['100x150','100 × 150 mm']]},
      {k:'type',   label:'Type',         kind:'seg',    opts:[['single','Single side'],['duplex','Duplex (front+back)']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1'],['v2','V2']]}
    ] },
  { id:'outpass',   name:'Out Pass',       w:85, h:55, note:'85 × 55 mm',  qty:210, duplexDesign:true,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['85x55','85 × 55 mm'],['90x60','90 × 60 mm']]},
      {k:'type',   label:'Type',         kind:'seg',    opts:[['single','Single side'],['duplex','Duplex (front+back)']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1'],['v2','V2']]}
    ] },
  { id:'nameplate', name:'Name Plate',     w:150, h:40, note:'150 × 40 mm', qty:60,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['150x40','150 × 40 mm'],['200x50','200 × 50 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'lanyard',   name:'Lanyard',        w:25, h:460, note:'25 × 460 mm strip', qty:180,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['25x460','25 × 460 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'mug',       name:'Mug',            w:200, h:90, note:'200 × 90 mm wrap', qty:90,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['200x90','200 × 90 mm'],['250x90','250 × 90 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'tshirt',    name:'T-Shirt',        w:300, h:420, note:'300 × 420 mm', qty:75,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['300x420','300 × 420 mm'],['250x350','250 × 350 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'logo',      name:'Logo',           w:60, h:60, note:'60 × 60 mm',  qty:240,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['60x60','60 × 60 mm'],['90x90','90 × 90 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'keychain',  name:'Keychain',       w:40, h:60, note:'40 × 60 mm',  qty:130,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['40x60','40 × 60 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'sublim',    name:'Sublimation',    w:200, h:280, note:'200 × 280 mm blank', qty:110,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['200x280','200 × 280 mm'],['250x350','250 × 350 mm']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] },
  { id:'other',     name:'Other',          w:100, h:100, note:'custom', qty:25,
    gallery:[
      {k:'size',   label:'Size variant', kind:'select', opts:[['100x100','100 × 100 mm'],['custom','Custom size']]},
      {k:'version',label:'Version',      kind:'select', opts:[['v1','V1']]}
    ] }
];
var RD_SHEETS = [
  { id:'a4',     name:'A4',            w:210,   h:297,   note:'210 × 297 mm · 10 card single side' },
  { id:'a3',     name:'A3',            w:297,   h:420,   note:'297 × 420 mm' },
  { id:'a2',     name:'A2',            w:420,   h:594,   note:'420 × 594 mm' },
  { id:'a5',     name:'A5',            w:148,   h:210,   note:'148 × 210 mm' },
  { id:'b5',     name:'B5',            w:176,   h:250,   note:'176 × 250 mm' },
  { id:'sra3',   name:'SRA3',          w:320,   h:450,   note:'320 × 450 mm · ID card' },
  { id:'12x18',  name:'12 × 18 in',    w:304.8, h:457.2, note:'304.8 × 457.2 mm · ID card' },
  { id:'13x19',  name:'13 × 19 in',    w:330.2, h:482.6, note:'330.2 × 482.6 mm · ID card' },
  { id:'11x17',  name:'11 × 17 in',    w:279.4, h:431.8, note:'279.4 × 431.8 mm · Tabloid' },
  { id:'letter', name:'Letter',        w:215.9, h:279.4, note:'215.9 × 279.4 mm' },
  { id:'legal',  name:'Legal',         w:215.9, h:355.6, note:'215.9 × 355.6 mm' },
  { id:'24x36',  name:'24 × 36 in',    w:609.6, h:914.4, note:'609.6 × 914.4 mm · wide / duplex' }
];
function RD_prodById(id){ var p=RD_PRODUCTS.filter(function(x){return x.id===id;})[0]; return p||RD_PRODUCTS[0]; }
function RD_sheetById(id){ var s=RD_SHEETS.filter(function(x){return x.id===id;})[0]; return s||RD_SHEETS[0]; }
function RD_cardById(id){ var c=RD_CARDSIZES.filter(function(x){return x.id===id;})[0]; return c||RD_CARDSIZES[2]; }
/* Auto imposition: per-side margins + H/V spacing driven (unit-aware) */
function RD_impose(){
  var s = RD_state.sheet || {}, prod = RD_prodById(s.product), sheet = RD_sheetById(s.sheet);
  var cs = (s.product==='idcard') ? RD_cardById(s.cardSize) : null;
  var pw = cs ? cs.w : prod.w, ph = cs ? cs.h : prod.h; /* card/product mm */
  var unit = s.unit || 'in';
  var toMM = (unit === 'in') ? 25.4 : 1; /* inches -> mm conversion */
  function mm(v, dflt){ var n = parseFloat(v); return isFinite(n) ? n*toMM : dflt; }
  /* custom paper size overrides the preset sheet when Customize is on */
  var useCustom = !!s.custom;
  var baseW = useCustom ? mm(s.customW, 210) : sheet.w;
  var baseH = useCustom ? mm(s.customH, 297) : sheet.h;
  /* orientation swaps sheet W/H (A4 landscape = 297x210, portrait = 210x297) */
  var landscape = (s.orientation || 'landscape') === 'landscape';
  var sheetW = landscape ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  var sheetH = landscape ? Math.min(baseW, baseH) : Math.max(baseW, baseH);
  var mL = mm(s.marginL, 0.2*toMM), mR = mm(s.marginR, 0.2*toMM);
  var mT = mm(s.marginT, 0.2*toMM), mB = mm(s.marginB, 0.2*toMM);
  var hSp = mm(s.hSpacing, 0), vSp = mm(s.vSpacing, 0);
  /* rotate90 swaps the effective card footprint (card drawn 90deg) */
  var rot = !!s.rotate90;
  var effW = rot ? ph : pw, effH = rot ? pw : ph;
  var cols = Math.max(1, Math.floor((sheetW - mL - mR + hSp) / (effW + hSp)));
  var rows = Math.max(1, Math.floor((sheetH - mT - mB + vSp) / (effH + vSp)));
  return { product:prod, card:cs, sheet:sheet, pw:pw, ph:ph, cols:cols, rows:rows, up:cols*rows,
           uw:sheetW - mL - mR, uh:sheetH - mT - mB, unit:unit, toMM:toMM, useCustom:useCustom,
           sheetW:sheetW, sheetH:sheetH, mL:mL, mR:mR, mT:mT, mB:mB, hSp:hSp, vSp:vSp, rot:rot,
           effW:effW, effH:effH, landscape:landscape };
}

/* ---------- Mock: Reusable Design Library (Layer 1) ---------- */
function RD_fd(k,label,type,required){ return { key:k, label:label, type:type, required:required }; }
var RD_designs = [
  { id:'TD-101', code:'EDUM-STD-01', name:'Modern Blue', owner:'platform', ownerName:'EdumID Platform', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#4F5BD5', status:'Published',
    revisions:[
      { v:4, status:'Published', created:'02 Nov 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('father_name',"Father's Name",'text',true), RD_fd('class','Class','dropdown',true), RD_fd('section','Section','dropdown',false), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] },
      { v:3, status:'Published', created:'18 Sep 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('class','Class','dropdown',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] },
      { v:2, status:'Archived', created:'22 Jul 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('photo','Student Photo','image',true) ] },
      { v:1, status:'Archived', created:'01 Jun 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('photo','Student Photo','image',true) ] }
    ] },
  { id:'TD-102', code:'EDUM-STD-02', name:'Colorful School', owner:'platform', ownerName:'EdumID Platform', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#0B6BCB', status:'Published',
    revisions:[
      { v:2, status:'Published', created:'09 Oct 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('admission_no','Admission No.','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('blood_group','Blood Group','text',false), RD_fd('qr_token','QR Code','system',true) ] },
      { v:1, status:'Published', created:'12 Aug 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-103', code:'EDUM-STD-03', name:'Orange Identity', owner:'platform', ownerName:'EdumID Platform', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#B3261E', status:'Published',
    revisions:[
      { v:1, status:'Published', created:'20 Oct 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('father_name',"Father's Name",'text',true), RD_fd('admission_no','Admission No.','text',true), RD_fd('blood_group','Blood Group','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-201', code:'VND-STD-01', name:'Classic Blue', owner:'vendor', ownerName:'V-201 · Rahul Verma', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#1E8E5A', status:'Published',
    revisions:[
      { v:3, status:'Published', created:'15 Nov 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('class','Class','dropdown',true), RD_fd('section','Section','dropdown',false), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] },
      { v:2, status:'Published', created:'01 Oct 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('class','Class','dropdown',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] },
      { v:1, status:'Archived', created:'10 Aug 2026', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('photo','Student Photo','image',true) ] }
    ] },
  { id:'TD-202', code:'VND-STD-02', name:'Green Identity', owner:'vendor', ownerName:'V-201 · Rahul Verma', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#9A6400', status:'Draft',
    revisions:[
      { v:1, status:'Draft', created:'28 Nov 2026', log:'First draft — blood_group added for campus health desk.', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('blood_group','Blood Group','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-203', code:'VND-STD-03', name:'Premium Gold', owner:'vendor', ownerName:'V-201 · Rahul Verma', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#9A6400', status:'Published',
    revisions:[
      { v:2, status:'Published', created:'20 Nov 2026', log:'Added admission_no + class; gold-foil accent zone.', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('admission_no','Admission No.','text',true), RD_fd('class','Class','dropdown',true), RD_fd('blood_group','Blood Group','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] },
      { v:1, status:'Published', created:'05 Oct 2026', log:'Initial layout.', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('class','Class','dropdown',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-204', code:'VND-STF-01', name:'Minimal White', owner:'vendor', ownerName:'V-201 · Rahul Verma', category:'Staff ID Card', product:'Staff ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#6B52B5', status:'Published',
    revisions:[
      { v:1, status:'Published', created:'22 Nov 2026', log:'Staff variant — no section/class, adds blood_group.', fieldDefs:[ RD_fd('full_name','Staff Name','text',true), RD_fd('admission_no','Staff ID No.','text',true), RD_fd('blood_group','Blood Group','text',false), RD_fd('photo','Staff Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-105', code:'EDUM-STD-05', name:'Heritage', owner:'platform', ownerName:'EdumID Platform', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#9A6400', status:'Published',
    revisions:[
      { v:1, status:'Published', created:'25 Oct 2026', log:'Classic serif identity; guardian line.', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('father_name',"Father's Name",'text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-106', code:'EDUM-STD-06', name:'Digital Minimal', owner:'platform', ownerName:'EdumID Platform', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#0B6BCB', status:'Published',
    revisions:[
      { v:1, status:'Published', created:'02 Nov 2026', log:'Data-light layout: name + photo + QR only.', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] },
  { id:'TD-205', code:'VND-STD-05', name:'Sports Badge', owner:'vendor', ownerName:'V-201 · Rahul Verma', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#1E8E5A', status:'Draft',
    revisions:[
      { v:1, status:'Draft', created:'28 Nov 2026', log:'First draft — awaiting design review.', fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('class','Class','dropdown',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] }
    ] }
];
function RD_byId(id){ return RD_designs.filter(function(d){ return d.id===id; })[0]; }
function RD_curRev(d){ // latest Published revision (highest v), else latest
  var pub = d.revisions.filter(function(r){ return r.status==='Published'; });
  var pool = pub.length ? pub : d.revisions;
  if (!pool.length) return null;
  return pool.reduce(function(a,b){ return (a.v>=b.v) ? a : b; });
}

/* ---------- Mock: Project Design Instances (Layer 2) ---------- */
var RD_instances = [
  { id:'PDI-01', projectId:'PRJ-2201', templateId:'TD-101', sourceRevision:4, instanceRev:1,
    status:'Configured', created:'21 Nov 2026', rule:null,
    mappings:[ {t:'full_name',p:'full_name',src:'alias'}, {t:'father_name',p:'father_name',src:'alias'}, {t:'class',p:'class',src:'alias'}, {t:'section',p:'section',src:'alias'}, {t:'photo',p:'photo',src:'exact'}, {t:'qr_token',p:'qr_token',src:'system'} ],
    revLog:[ {v:1,at:'21 Nov 2026',note:'Instance created from Modern Blue rev 4.'} ] },
  { id:'PDI-02', projectId:'PRJ-2201', templateId:'TD-102', sourceRevision:2, instanceRev:1,
    status:'Proof Pending', created:'23 Nov 2026', rule:{ field:'class', op:'Is one of', values:['1','2','3'] },
    mappings:[ {t:'full_name',p:'full_name',src:'alias'}, {t:'admission_no',p:'admission_no',src:'alias'}, {t:'photo',p:'photo',src:'exact'}, {t:'blood_group',p:'blood_group',src:'manual'}, {t:'qr_token',p:'qr_token',src:'system'} ],
    revLog:[ {v:1,at:'23 Nov 2026',note:'Instance created from Colorful School rev 2; rule set to classes 1-3.'} ] },
  { id:'PDI-03', projectId:'PRJ-2201', templateId:'TD-103', sourceRevision:1, instanceRev:1,
    status:'Locked', created:'18 Nov 2026', lockedAt:'19 Nov 2026', rule:{ field:'class', op:'Is one of', values:['6','7','8'] },
    mappings:[ {t:'full_name',p:'full_name',src:'alias'}, {t:'father_name',p:'father_name',src:'alias'}, {t:'admission_no',p:'admission_no',src:'alias'}, {t:'blood_group',p:'blood_group',src:'manual'}, {t:'photo',p:'photo',src:'exact'}, {t:'qr_token',p:'qr_token',src:'system'} ],
    proof:{ rev:1, generated:'19 Nov 2026', assigned:410, unassigned:12, conflicts:0, batch:'PB-8841', cards:410, printed:'22 Nov 2026', reprinted:3, locked:true },
    revLog:[ {v:1,at:'18 Nov 2026',note:'Instance created from Orange Identity rev 1.'}, {v:1,at:'19 Nov 2026',note:'Proof generated (410 cards) and locked.'} ] }
];
function RD_projById(id){ return RD_projects.filter(function(p){ return p.id===id; })[0]; }
function RD_instById(id){ return RD_instances.filter(function(i){ return i.id===id; })[0]; }

/* ---------- Compatibility Engine (M3) ---------- */
function RD_compat(d, rev, form){
  var enabled = (form && form.fields) ? form.fields.filter(function(f){ return f.enabled; }) : [];
  var missingReq=[], missingOpt=[], typeMis=[], matched=[];
  rev.fieldDefs.forEach(function(fd){
    var pf = enabled.filter(function(f){ return RD_keyMatch(fd.key, f.key); })[0];
    if (!pf){ if (fd.required) missingReq.push(fd.key); else missingOpt.push(fd.key); return; }
    if (fd.type!=='system' && pf.type!==fd.type){ typeMis.push(fd.key); if (fd.required) missingReq.push(fd.key); return; }
    matched.push(fd.key);
  });
  var grade = missingReq.length ? 'incompatible' : ((missingOpt.length||typeMis.length) ? 'partial' : 'fully');
  return { grade:grade, matched:matched, missingReq:missingReq, missingOpt:missingOpt, typeMis:typeMis };
}
var RD_GRADE_CHIP = { fully:'success', partial:'warn', incompatible:'danger' };
var RD_GRADE_LBL  = { fully:'Ready (fully compatible)', partial:'Review (partially compatible)', incompatible:'Blocked (incompatible)' };
function RD_gradeChip(c){ return '<span class="chip '+(RD_GRADE_CHIP[c.grade]||'')+'">'+RD_GRADE_LBL[c.grade]+'</span>'; }

/* ---------- Field mapping suggestion (M4) ---------- */
function RD_mappings(d, rev, form){
  var enabled = (form && form.fields) ? form.fields.filter(function(f){ return f.enabled; }) : [];
  return rev.fieldDefs.map(function(fd){
    var pf = enabled.filter(function(f){ return RD_keyMatch(fd.key, f.key); })[0];
    var st, pkey = pf ? pf.key : '—';
    if (!pf) st = fd.required ? 'missing' : 'optional-missing';
    else if (fd.type==='system') st = 'system';
    else if (pf.type!==fd.type) st = 'incompatible';
    else st = 'mapped';
    return { t:fd, pkey:pkey, status:st };
  });
}
var RD_MAP_CHIP = { mapped:'success', 'system':'info', 'optional-missing':'warn', missing:'danger', incompatible:'danger' };
var RD_MAP_LBL  = { mapped:'Mapped', 'system':'System generated', 'optional-missing':'Optional unavailable', missing:'Missing (required)', incompatible:'Type mismatch' };

/* ---------- Applicability rule builder ---------- */
var RD_OPS = { text:['Equals','Not equals','Contains','Starts with','Ends with'], dropdown:['Is one of','Is not one of'], date:['Before','After','Between'], image:[], system:[] };
function RD_opsFor(type){ return RD_OPS[type] || ['Is empty','Is not empty']; }
function RD_ruleMatchCount(rule, project){
  // mock: deterministic count so the UI shows a real number, illustrative only
  if (!rule || !rule.field || !rule.values || !rule.values.length) return 0;
  var n = project.students;
  var base = Math.max(40, Math.round(n * 0.18));
  return rule.field==='class' ? Math.min(n, base*3) : base;
}
function RD_ruleConflict(rule, ignoreId){
  return RD_instances.some(function(i){ return i.id!==ignoreId && i.rule && i.rule.field===rule.field && i.rule.op===rule.op; });
}

/* ---------- Auto Data Builder (M5) ---------- */
function RD_autoLayout(project, keys){
  var sel = keys && keys.length ? keys : project.form.fields.filter(function(f){ return f.enabled; }).map(function(f){ return f.key; });
  var has = function(k){ return sel.indexOf(k)>=0 || sel.indexOf('all')>=0; };
  var rows = [];
  rows.push({ zone:'Header', el: has('school_logo') ? 'School Logo + School Name' : 'School Name' });
  rows.push({ zone:'Photo', el: has('photo') ? 'Student Photo (1:1 crop, square mask)' : '—' });
  var idBits=[]; if(has('full_name'))idBits.push('Student Name'); if(has('admission_no'))idBits.push('Admission No.'); if(has('class'))idBits.push('Class/Section');
  rows.push({ zone:'Identity', el: idBits.length ? idBits.join(' · ') : 'Student Name' });
  if (has('father_name')) rows.push({ zone:'Guardian', el:"Father's Name" });
  if (has('blood_group')) rows.push({ zone:'Meta', el:'Blood Group' });
  rows.push({ zone:'Footer', el: has('qr_token') ? 'QR Code (verification token) + Valid Till' : 'Valid Till' });
  return rows;
}

/* ---------- Render helpers ---------- */
function RD_es(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function RD_chip(t,tone){ return '<span class="chip '+(tone||'')+'">'+RD_es(t)+'</span>'; }
function RD_num(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function RD_mockCard(d){
  return '<div class="rd-card-mock"><div class="rd-mock-band" style="background:'+RD_es(d.tint)+'">'+RD_es((d.name||'DESIGN').toUpperCase().slice(0,12))+'</div>'+
    '<div class="rd-mock-body"><div class="rd-mock-photo"></div><div class="rd-mock-lines"><i class="b"></i><i></i><i></i><i></i></div></div>'+
    '<div class="rd-mock-qr"></div></div>';
}
function RD_designCard(d, opts){
  opts = opts || {};
  var rev = RD_curRev(d), cur = rev ? ('v'+rev.v) : '—';
  var ownerTone = d.owner==='platform' ? 'primary' : '';
  var ownerLabel = d.owner==='platform' ? 'EdumID Master' : 'My Design';
  var compat = '';
  if (opts.project){
    var c = RD_compat(d, rev, RD_projById(opts.project).form);
    compat = '<div>'+RD_gradeChip(c)+(c.missingReq.length?' <span class="chip danger">'+RD_es(c.missingReq.join(', '))+' required</span>':'')+'</div>';
  }
  var actions = '';
  if (d.owner==='vendor'){
    actions = '<button class="btn btn-outline" data-act="rd-preview" data-id="'+d.id+'">'+ic('eye')+'Preview</button><button class="btn btn-outline" data-act="rd-newrev" data-id="'+d.id+'">'+ic('plus')+'New revision</button>'+
      (d.status==='Draft' ? '<button class="btn btn-primary" data-act="rd-publish" data-id="'+d.id+'">'+ic('check')+'Publish</button>' : '')+
      (rev && rev.status==='Published' ? '<button class="btn btn-primary" data-act="rd-use" data-id="'+d.id+'">'+ic('layers')+'Use in project</button>' : '');
  } else {
    actions = '<button class="btn btn-outline" data-act="rd-preview" data-id="'+d.id+'">'+ic('eye')+'Preview</button><button class="btn btn-primary" data-act="rd-use" data-id="'+d.id+'">'+ic('layers')+'Use in project</button>';
  }
  return '<div class="rd-card"><div class="rd-thumb" style="background:'+RD_es(d.tint)+'14;cursor:pointer" data-act="rd-design" data-id="'+d.id+'" title="View revision history">'+RD_mockCard(d)+'</div>'+
    '<div class="rd-body"><div class="rd-name">'+RD_es(d.name)+'</div>'+
    '<div class="rd-meta">'+RD_chip(d.category,'primary')+RD_chip(ownerLabel,ownerTone)+(d.owner==='platform'?RD_chip('Shared · all users','info'):'')+RD_chip(cur)+RD_chip(d.status,d.status==='Published'?'success':(d.status==='Draft'?'info':''))+'</div>'+
    '<div class="card-sub">'+RD_es(d.code)+' · '+RD_es(d.w)+'×'+RD_es(d.h)+' mm · '+RD_es(d.orient)+' · '+RD_es(d.frontBack)+'</div>'+
    (compat?('<div style="margin-top:4px">'+compat+'</div>'):'')+
    '</div><div class="rd-actions">'+actions+'</div></div>';
}

/* ---------- Screens ---------- */
var RD_ROLES = [
  { id:'designer',  label:'Designer',       role:'Staff Designer · Design Studio', screens:['mydesigns','master','gallery','rendercore','autolayout','registry'] },
  { id:'owner',     label:'Project Owner',  role:'Principal / Admin · ID Project', screens:['projects','instances','compat','matrix','rules','csv','validation','auto'] },
  { id:'production',label:'Production',     role:'Vendor / Production Manager',    screens:['rendercore','autolayout','print','change'] },
  { id:'govern',    label:'Governance',     role:'Super Admin · Governance',       screens:['perms','matall','tickets','qa','decisions','datamodel'] }
];
function RD_role(){ return RD_ROLES.filter(function(r){ return r.id===RD_state.role; })[0] || RD_ROLES[0]; }
function RD_flatTabs(){ return RD_role().screens; }
function RD_flowIdx(tab){ return RD_role().screens.indexOf(tab); }
function RD_roleHas(tab){ return RD_role().screens.indexOf(tab)>=0; }
function RD_tabLabel(t){ var m={mydesigns:'My Design Library',master:'Master Library',gallery:'Template Gallery',rendercore:'Render Core (DV1)',autolayout:'Auto Layout Engine',projects:'Projects',instances:'Project Instances',compat:'Compatibility',matrix:'Compatibility Matrix',rules:'Rule Builder (Assignment)',registry:'Field Registry',csv:'Zero-Mapping CSV',validation:'Validation',auto:'Auto Data Builder',print:'Print Engine',change:'Change Control',datamodel:'Data Model (proposed)',perms:'Permissions (PRS §9)',matall:'Permission Matrix 16×22',tickets:'Support Tickets (ch21)',qa:'QA Pack (ch29)',decisions:'Open Decisions (ch30)'}; return m[t]||t; }
function RD_flowBar(){
  var role = RD_role(), scr = role.screens, idx = RD_flowIdx(RD_state.tab);
  var nodes = scr.map(function(t,i){
    var cls = i<idx ? 'done' : (i===idx ? 'cur' : 'todo');
    return '<button class="rd-flow-node '+cls+'" data-act="rd-flow-stage" data-tab="'+t+'">'+
      '<span class="rd-flow-dot">'+(i<idx?'✓':(i+1))+'</span><span class="rd-flow-lbl">'+RD_es(RD_tabLabel(t))+'</span></button>';
  }).join('');
  var prev = idx>0?scr[idx-1]:null, next = idx<scr.length-1?scr[idx+1]:null;
  return '<div class="rd-flow"><span class="rd-flow-role">'+RD_es(role.label)+'</span>'+nodes+'<div class="rd-flow-nav">'+
    (prev?'<button class="btn" data-act="rd-flow-prev" data-tab="'+prev+'">‹ Prev</button>':'')+
    '<span class="rd-flow-pos">Step '+(idx+1)+' / '+scr.length+'</span>'+
    (next?'<button class="btn primary" data-act="rd-flow-next" data-tab="'+next+'">Next ›</button>':'')+
    '</div></div>';
}
/* Production flow: Render Core + Auto Layout as READ-ONLY reference cards (collapsed hash+status, expandable) */
function RD_productionRef(tab){
  if(RD_state.refExpand === tab){
    /* expanded full view (read-only reference) */
    var full = (tab==='rendercore') ? RD_screenRenderCore() : RD_screenAutoLayout();
    return '<div class="card"><div class="card-head"><div class="card-title">'+(tab==='rendercore'?'Render Core (DV1)':'Auto Layout Engine (DV4)')+' <span class="chip info">read-only reference</span></div><span class="card-action"><button class="btn btn-sm btn-outline" data-act="rd-ref-toggle" data-tab="'+tab+'">Collapse</button></span></div><div>'+full+'</div></div>';
  }
  if(tab==='rendercore'){
    return '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Render Core (DV1)</div><span class="card-action"><button class="btn btn-sm btn-outline" data-act="rd-ref-toggle" data-tab="rendercore">Expand</button></span></div>'+
      '<div class="rd-sch-picker" style="margin-bottom:8px"><span class="chip success">hash 4a8aaeb4</span><span class="chip info">RDL-CORE-1.0</span><span class="chip success">PASS · locked</span></div>'+
      '<div class="cell-sub">Read-only · Designer stage. Preview = proof = print (byte-identical) — checksum gate pe verify. Full render detail dekhne ke liye Expand.</div></div>';
  }
  if(tab==='autolayout'){
    return '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Auto Layout Engine (DV4)</div><span class="card-action"><button class="btn btn-sm btn-outline" data-act="rd-ref-toggle" data-tab="autolayout">Expand</button></span></div>'+
      '<div class="rd-sch-picker" style="margin-bottom:8px"><span class="chip success">mode 2 · Auto-fit</span><span class="chip success">PASS</span><span class="chip info">min font 6pt</span></div>'+
      '<div class="cell-sub">Read-only · Designer stage. Text auto-fit/wrap/balance; overflow/overlap VAL-E08 flagged. Full layout detail ke liye Expand.</div></div>';
  }
  return '';
}
function RD_nav(){
  var role = RD_role();
  var flow = '<div class="nav-group-title">'+RD_es(role.role)+' · Flow</div>'+
    role.screens.map(function(t,ti){
      var active = RD_state.tab===t ? ' active' : '';
      return '<button class="nav-item'+active+'" data-act="rd-nav" data-tab="'+t+'">'+
        '<span class="nav-badge">'+(ti+1)+'</span>'+
        '<span class="nav-label">'+RD_es(RD_tabLabel(t))+'</span></button>';
    }).join('');
  var related = '<div class="nav-group-title">Related apps</div>'+
    '<a class="nav-item" href="index.html">'+ic('home')+'<span class="nav-label">Role Hub</span></a>'+
    '<a class="nav-item" href="vendor_console.html">'+ic('factory')+'<span class="nav-label">Vendor console</span></a>'+
    '<a class="nav-item" href="super_admin_console.html">'+ic('shieldCheck')+'<span class="nav-label">Super Admin</span></a>'+
    '<a class="nav-item" href="staff_designer_console.html">'+ic('edit')+'<span class="nav-label">Staff Designer</span></a>'+
    '<a class="nav-item" href="../Mobile_Design/principal_app_prototype.html">'+ic('school')+'<span class="nav-label">Principal (mobile)</span></a>';
  return flow + related;
}
/* ---------- Drill-down drawer (UI/UX: click any row/card → detail) ---------- */
var RD_batches = [
  { id:'PB-8841', b:'PB-8841', cards:410, op:'Anil K.', mach:'M-03', st:'Printing', qc:'—', proof:'PDI-02', sheets:41, detail:'Front + back printed. Checksum matched. On machine M-03.' },
  { id:'PB-8842', b:'PB-8842', cards:250, op:'Suresh R.', mach:'M-01', st:'QC hold', qc:'2% defect', proof:'PDI-01', sheets:25, detail:'QC found edge misprint on 5 cards. Held before release.' },
  { id:'PB-8843', b:'PB-8843', cards:120, op:'—', mach:'—', st:'Assigned', qc:'—', proof:'PDI-03', sheets:12, detail:'Assigned to production queue. Awaiting operator pickup.' }
];
var RD_tickets = [
  { id:'TKT-2401', cat:'Proof correction', sub:'Wrong class printed on 12 cards', pri:'High', st:'Assigned', owner:'Staff Designer', sla:'2h 14m', by:'Principal · R.K. Sharma', on:'28 Nov 2026', thread:['Raised — Principal R.K. Sharma reported class mismatch on 12 cards.','Triage — priority High, SLA 2h.','Assigned — Staff Designer A. Gupta.'] },
  { id:'TKT-2402', cat:'Reprint request', sub:'Damaged card — Diya Patel (ADM-0187)', pri:'Med', st:'In Progress', owner:'Production Manager', sla:'6h 02m', by:'Parent · Diya', on:'28 Nov 2026', thread:['Raised — Parent reported damaged card on delivery.','Assigned — Production Manager S. Rao.','In Progress — reprint queued after batch PB-8842 QC.'] },
  { id:'TKT-2403', cat:'Data issue', sub:'Photo missing for 9 students (CSV import)', pri:'High', st:'Triage', owner:'—', sla:'1h 40m', by:'Field Exec · A. Kumar', on:'29 Nov 2026', thread:['Raised — 9 student photos missing after CSV import.','Triage — awaiting data clerk upload.'] },
  { id:'TKT-2404', cat:'Design change', sub:'Request colour change on back panel', pri:'Low', st:'Open', owner:'—', sla:'24h', by:'Staff Designer', on:'29 Nov 2026', thread:['Raised — Staff Designer requests palette change.','Open — awaits owner decision (A-32).'] }
];
var RD_VALC = [
  /* Design Studio VDP Spec v1.0 ch15.1 — Error catalogue (exact codes/conditions) */
  { id:'VAL-E01', sev:'E', msg:'Missing mandatory field value', blocks:'Proof and print', act:'Edit the student record' },
  { id:'VAL-E02', sev:'E', msg:'Missing mandatory photo', blocks:'Proof and print', act:'Capture or upload photo' },
  { id:'VAL-E03', sev:'E', msg:'Record has no design assignment', blocks:'Proof', act:'Add or extend a rule' },
  { id:'VAL-E04', sev:'E', msg:'Photo below the hard minimum resolution', blocks:'Proof and print', act:'Replace the photo' },
  { id:'VAL-E05', sev:'E', msg:'Design mapping unresolved', blocks:'Proof', act:'Resolve mapping (ch8)' },
  { id:'VAL-E06', sev:'E', msg:'Assignment conflict (more than one design)', blocks:'Proof', act:'Edit rules' },
  { id:'VAL-E07', sev:'E', msg:'QR or barcode data invalid or generation failure', blocks:'Proof and print', act:'Fix data or QR configuration' },
  { id:'VAL-E08', sev:'E', msg:'Duplicate QR token, card serial or print identifier', blocks:'Print', act:'Regenerate identifier' },
  { id:'VAL-E09', sev:'E', msg:'Font unavailable or not embeddable', blocks:'Publish, proof, print', act:'Replace font' },
  { id:'VAL-E10', sev:'E', msg:'Element outside the printable area (trim)', blocks:'Publish, proof', act:'Move element' },
  { id:'VAL-E11', sev:'E', msg:'Proof not approved or not locked', blocks:'Print', act:'Complete proof workflow' },
  { id:'VAL-E12', sev:'E', msg:'Invalid or unpublished design revision referenced', blocks:'Proof and print', act:'Select a published revision' },
  { id:'VAL-E13', sev:'E', msg:'Text overflow beyond fit rules', blocks:'Proof and print', act:'Adjust element or data' },
  { id:'VAL-E14', sev:'E', msg:'Required asset missing or corrupt', blocks:'Publish, proof, print', act:'Upload asset' },
  /* ch15.2 — Warning catalogue */
  { id:'VAL-W01', sev:'W', msg:'Long student name abbreviated or shrunk to minimum', act:'Review rendered result; accept or edit data' },
  { id:'VAL-W02', sev:'W', msg:'Optional field empty', act:'Accept (element hides or fallback shows)' },
  { id:'VAL-W03', sev:'W', msg:'Low-resolution photo (below target, above hard minimum)', act:'Replace photo or accept' },
  { id:'VAL-W04', sev:'W', msg:'Text near the safe margin', act:'Move element or accept' },
  { id:'VAL-W05', sev:'W', msg:'QR code potentially too small or low contrast', act:'Enlarge or accept after test scan' },
  { id:'VAL-W06', sev:'W', msg:'Glyph fallback font used for some characters', act:'Choose a font with full coverage' },
  { id:'VAL-W07', sev:'W', msg:'Photo crop issue (face off-centre or cropped)', act:'Adjust photo crop in student record' },
  { id:'VAL-W08', sev:'W', msg:'Data format warning (unusual date, number or case)', act:'Correct data' },
  { id:'VAL-W09', sev:'W', msg:'Text truncated with ellipsis', act:'Edit data or element' },
  { id:'VAL-W10', sev:'W', msg:'Colour outside printer gamut after CMYK conversion', act:'Adjust colour or accept' }
];
function RD_drow(k, v){ return '<div class="row"><span class="k">'+RD_es(k)+'</span><span class="v">'+v+'</span></div>'; }
function RD_traceRef(refs){ return '<div class="rd-dkv" style="margin-top:12px;padding:8px 10px;border-left:3px solid var(--primary);background:var(--surface-container-lowest);border-radius:0 6px 6px 0"><b style="font-size:11px;letter-spacing:.4px;color:var(--primary)">TRACE</b><div style="font-size:12px;margin-top:2px">'+refs.map(function(x){ return x.t+': '+x.d; }).join('<br>')+'</div></div>'; }
/* VDP Spec v2.0 ch29.2 — the nine drill levels (L0..L8) as a chain */
function RD_levelChain(levels){ return '<div class="rd-dkv" style="margin:0 0 12px"><b style="font-size:11px;letter-spacing:.4px;color:var(--on-surface-variant)">DRILL LEVELS · v2.0 ch29.2</b><div style="margin-top:4px">'+levels.map(function(l){ return '<span class="chip" style="margin:2px 4px 2px 0">L'+l[0]+' '+RD_es(l[1])+'</span>'; }).join('')+'</div></div>'; }
/* VDP Spec v2.0 annotation — drill-down layer marker */
function RD_v2Note(){ return '<div class="rd-dkv" style="margin-top:12px;padding:8px 10px;border-left:3px solid var(--tertiary);background:var(--surface-container-lowest);border-radius:0 6px 6px 0"><b style="font-size:11px;letter-spacing:.4px;color:var(--tertiary)">V2.0</b><div style="font-size:12px;margin-top:2px">Drill-down layer · VDP Spec v2.0 ch29-36 (ch1-27 unchanged). W-ID + L-levels + step traces DT-n.s + state machines ST-n + dialogs DL-nn.</div></div>'; }
/* VDP Spec v2.0 ch35.1 — compatibility decision table (Ready / Review / Blocked) */
function RD_decisionTable(){
  var rows = [
    ['All required fields matched AND no type mismatch','Ready','fully'],
    ['Required missing but replaceable via alias / type-cast OR optional missing','Review','partial'],
    ['Required missing & not replaceable OR type mismatch on a required field','Blocked','incompatible'],
    ['Zero designs Ready for a project','Blocked — no silent default, exactly-one rule (ch10.3)','incompatible'],
    ['More than one design Ready for a project','Review — resolver must pick one (A-19)','partial']
  ];
  return '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Compatibility decision table · v2.0 ch35.1</div><span class="card-action chip">ST-5</span></div><table class="rd-table"><thead><tr><th>Rule</th><th>Grade</th></tr></thead><tbody>'+
    rows.map(function(r){ return '<tr><td>'+RD_es(r[0])+'</td><td>'+RD_gradeChip({grade:r[2]})+'</td></tr>'; }).join('')+'</tbody></table></div>';
}
function RD_drillOpen(c){
  RD_el('rdDrawerTitle').querySelector('h2').textContent = c.title;
  RD_el('rdDrawerTitle').querySelector('p').textContent = c.sub || '';
  RD_el('rdDrawerBody').innerHTML = c.body;
  RD_el('rdDrawerFoot').innerHTML = c.foot || '<button class="btn" data-act="rd-drawer-close">Close</button>';
  RD_el('rdDrawer').classList.add('on');
  RD_el('rdDrawerOvl').classList.add('on');
}
function RD_drillClose(){
  RD_el('rdDrawer').classList.remove('on');
  RD_el('rdDrawerOvl').classList.remove('on');
}
function RD_drill(type, id){
  if (type==='project'){ var p=RD_projById(id); if(!p) return; var insts=RD_instances.filter(function(i){return i.projectId===p.id;}); var locked=insts.filter(function(i){return i.status==='Locked';}).length;
    RD_drillOpen({ title:p.name, sub:p.school+' · '+p.product,
      body: RD_levelChain([[2,'Tile · projects'],[3,'Record · project'],[5,'Control · select design']])+RD_drow('Students', RD_num(p.students))+RD_drow('Academic year','2026-27')+RD_drow('Form Settings', p.form.fields.filter(function(f){return f.enabled;}).length+' enabled / '+p.form.fields.length+' fields · v'+(p.id==='PRJ-2202'?'1':'3'))+RD_drow('Instances', insts.length+' ('+locked+' locked)')+
        '<div class="rd-dkv" style="margin:14px 0 4px"><b>Enabled Form Settings fields</b></div>'+p.form.fields.filter(function(f){return f.enabled;}).map(function(f){ return '<div class="row"><span class="k">'+RD_es(f.label)+'</span><span class="v">'+RD_chip(f.type)+'</span></div>'; }).join('')+
        RD_traceRef([{t:'DT-16.1→16.8', d:'M-01 product → M-02 project → M-03 11 fields → M-04 browse/thumbnails → M-05 preview → A-12 select design → M-06 confirm mapping (A-15)'},{t:'DT-22', d:'M-12 save + submit → proof generation starts'},{t:'DT-8', d:'vendor Use in Project → instance + mapping screen'}])+RD_v2Note(),
      foot: '<button class="btn" data-act="rd-drawer-close">Close</button><button class="btn btn-primary" data-act="rd-pick-project" data-id="'+p.id+'">Select project</button>' });
  } else if (type==='batch'){ var b=RD_batches.filter(function(x){return x.id===id;})[0]; if(!b) return;
    RD_drillOpen({ title:'Batch '+b.b, sub:'Print batch · proof '+b.proof,
      body: RD_levelChain([[2,'List · batches'],[3,'Record · batch'],[4,'Tab · QC'],[5,'Control · start / release']])+RD_drow('Status', RD_chip(b.st,b.st==='Printing'?'info':(b.st==='QC hold'?'warn':'success')))+RD_drow('Cards', RD_num(b.cards))+RD_drow('Sheets', b.sheets)+RD_drow('Operator', RD_es(b.op))+RD_drow('Machine', RD_es(b.mach))+RD_drow('QC', RD_es(b.qc))+'<div class="rd-dkv" style="margin-top:12px">'+RD_es(b.detail)+'</div>'+
        RD_traceRef([{t:'DT-25.1→25.13', d:'print job generator — order Confirmed → proof Locked (VAL-E11) → gate (A-35) → generate files (A-36, checksum MSG-42) → release (A-37)'},{t:'DT-26/DT-27', d:'assign operator + machine (A-38) → start printing (A-39, PM only)'},{t:'DT-29.1→29.8', d:'QC — checklist, sample size, pass/fail, defect reasons, photos (A-43); fail prompts reprint'},{t:'ST-9', d:'Print batch state machine (v2.0 ch32)'}])+RD_v2Note(),
      foot: '<button class="btn" data-act="rd-drawer-close">Close</button><button class="btn btn-primary" data-act="rd-release">Release</button>' });
  } else if (type==='ticket'){ var t=RD_tickets.filter(function(x){return x.id===id;})[0]; if(!t) return;
    var tone = t.pri==='High'?'danger':(t.pri==='Med'?'warn':'');
    RD_drillOpen({ title:t.id, sub:t.cat+' · '+t.sub,
      body: RD_levelChain([[2,'List · tickets'],[3,'Record · ticket'],[4,'Tab · thread']])+RD_drow('Priority', RD_chip(t.pri,tone))+RD_drow('Status', RD_chip(t.st,'info'))+RD_drow('Owner', RD_es(t.owner))+RD_drow('SLA', t.sla)+RD_drow('Raised by', RD_es(t.by))+RD_drow('On', t.on)+
        '<div class="rd-dkv" style="margin:14px 0 4px"><b>Thread</b></div>'+t.thread.map(function(x,i){ return '<div class="row"><span class="k">'+(i+1)+'.</span><span class="v" style="font-weight:400;text-align:left">'+RD_es(x)+'</span></div>'; }).join('')+
        RD_traceRef([{t:'Blueprint ch21', d:'support workflow — raise → triage → assign → respond → resolve'},{t:'A-32/A-33', d:'change request raise + decide (proof change control)'}])+RD_v2Note(),
      foot: '<button class="btn" data-act="rd-drawer-close">Close</button>' });
  } else if (type==='field'){ var f=RD_regById(id); if(!f) return;
    RD_drillOpen({ title:f.en, sub:f.id+' · '+f.cat,
      body: RD_levelChain([[2,'Registry · fields'],[3,'Record · field'],[5,'Control · map / request change']])+RD_drow('Type', RD_chip(f.type))+RD_drow('Sensitivity', RD_chip(f.sens||'standard', (f.sens==='sensitive'?'danger':'')))+RD_drow('Hindi label', RD_es(f.hi||'—'))+RD_drow('Source', RD_es(f.src||'global'))+RD_drow('Aliases', RD_es((f.alias||[]).join(', ')||'—'))+RD_drow('Required', f.req?'Yes':'No')+
        '<div class="rd-dkv" style="margin-top:12px">'+(f.sens==='sensitive'?'<b>⚠ Sensitive:</b> never rendered in the QR code (ch28.10).':'Standard field — usable in QR, PDF and preview.')+'</div>'+
        RD_traceRef([{t:'ch8', d:'field registry — stable identity, alias + type auto-map'},{t:'DT-12.1→12.8', d:'W-11 Mapping tab → Auto map all (A-13) → Needs attention → choose field (A-14) → Test → Mark as not used / Request form change (DL-07) → Confirm mapping (A-15)'},{t:'ST-4', d:'Mapping row state machine (v2.0 ch32)'}])+RD_v2Note(),
      foot: '<button class="btn" data-act="rd-drawer-close">Close</button>' });
  } else if (type==='validation'){ var v=RD_VALC.filter(function(x){return x.id===id;})[0]; if(!v) return;
    RD_drillOpen({ title:v.id, sub:v.sev==='E'?'Error (spec ch15.1)':'Warning (spec ch15.2)',
      body: RD_levelChain([[2,'Validation · results'],[3,'Record · error'],[5,'Control · fix / skip']])+RD_drow('Severity', RD_chip(v.sev==='E'?'Error':'Warning', v.sev==='E'?'danger':'warn'))+RD_drow('Condition', RD_es(v.msg))+(v.blocks?RD_drow('Blocks', RD_chip(v.blocks,'danger')):'')+RD_drow('Action', RD_es(v.act))+(v.sev==='E'?RD_drow('Recovery (ch35.5)', 'ER-'+v.id.slice(4)+' · '+RD_es(v.act)):RD_drow('Dialog', 'DL-09 Skip warning'+(v.id==='VAL-W01'?' (long name accepted)':'')))+
        '<div class="rd-dkv" style="margin-top:12px">Runs on every proof render, CSV import and print gate. An error blocks the listed gates until resolved (no silent default, exactly-one design).</div>'+
        RD_traceRef([{t:'DT-13.1→13.7', d:'open Validation errors (W-08) → Missing photos → open record (VAL-E02) → Replace photo → Revalidate → Skip permitted warning (DL-09) → Save and submit enabled'},{t:'DT-21', d:'M-11 error record → replace photo → revalidate → counts update'}])+RD_v2Note(),
      foot: '<button class="btn" data-act="rd-drawer-close">Close</button>' });
  } else if (type==='compat'){ var d=RD_byId(id); if(!d) return; var rev=RD_curRev(d); var p=RD_projById(RD_state.projectId)||RD_projects[0]; var c=RD_compat(d,rev,p.form); var maps=RD_mappings(d,rev,p.form);
    RD_drillOpen({ title:d.name, sub:'rev '+rev.v+' · '+p.name,
      body: RD_levelChain([[2,'List · instances'],[3,'Record · design'],[4,'Tab · mapping'],[5,'Control · request form change / use']])+RD_drow('Grade', RD_gradeChip(c))+RD_drow('Compatible fields', c.matched.length+'/'+(rev.fieldDefs?rev.fieldDefs.length:0))+RD_drow('Missing required', c.missingReq.length)+RD_drow('Type mismatch', c.typeMis.length)+RD_drow('State machine', 'ST-5 Compatibility state (v2.0 ch32)')+
        '<div class="rd-dkv" style="margin:14px 0 4px"><b>Field-by-field</b></div>'+maps.map(function(x){ var lbl=RD_MAP_LBL[x.status]||x.status; var tone=RD_MAP_CHIP[x.status]||''; return '<div class="row"><span class="k">'+RD_es(x.t.label||x.t.key)+'</span><span class="v">'+RD_chip(lbl,tone)+'</span></div>'; }).join('')+
        RD_traceRef([{t:'DT-12.1→12.8', d:'W-11 Mapping tab → Auto map all (A-13) → Needs attention → choose field (A-14) → Test → Mark as not used / Request form change (DL-07) → Confirm mapping (A-15)'},{t:'DT-6', d:'blocked design → mapping tab → choose field / request form change'},{t:'ch35.1', d:'compatibility decision table — Ready / Review / Blocked (ch10.2)'}])+RD_v2Note(),
      foot: '<button class="btn" data-act="rd-drawer-close">Close</button><button class="btn btn-primary" data-act="rd-use" data-id="'+d.id+'">Use in project</button>' });
  }
}
function RD_pageHead(title, sub, actions){
  var wid = RD_state.wid ? '<span class="chip info" style="margin-left:8px;vertical-align:middle">'+RD_es(RD_state.wid)+'</span>' : '';
  return '<div class="page-head"><div><h1>'+RD_es(title)+wid+'</h1><p>'+RD_es(sub)+'</p></div>'+(actions?'<div class="head-actions">'+actions+'</div>':'')+'</div>';
}
function RD_projectPicker(){
  return '<div class="field"><label>Project</label><select data-rd="projectId">'+RD_projects.map(function(p){
    return '<option value="'+p.id+'"'+(RD_state.projectId===p.id?' selected':'')+'>'+RD_es(p.name)+' · '+RD_es(p.school)+'</option>';
  }).join('')+'</select><div class="hint">The project provides the Form Settings the compatibility engine reads.</div></div>';
}
function RD_formSettingsPanel(project){
  var rows = project.form.fields.map(function(f){
    var state = f.enabled ? (f.required?'<span class="chip danger">Required</span>':'<span class="chip">Optional</span>') : '<span class="chip warn">Disabled</span>';
    return '<tr><td><div class="cell-main">'+RD_es(f.label)+'</div><div class="cell-sub">'+RD_es(f.key)+'</div></td><td>'+RD_chip(f.type)+'</td><td>'+state+'</td></tr>';
  }).join('');
  return '<div class="table-wrap"><table class="data"><thead><tr><th>Field</th><th>Type</th><th>State</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}

function RD_screenMyDesigns(){
  var mine = RD_designs.filter(function(d){ return d.owner==='vendor'; });
  return RD_pageHead('My Design Library','Vendor-owned reusable designs. Create once, reuse across projects. Published revisions are immutable (BR-073).',
      '<button class="btn btn-primary" data-act="rd-create">'+ic('plus')+'New design</button>')+
    '<div class="banner info" style="margin-bottom:20px">'+ic('info')+'<div><strong>Layer 1 · Reusable Master Design</strong>'+
    'These are vendor-owned templates. Use them in any eligible project; each use creates an independent <b>Project Design Instance</b> (Layer 2) so master edits never change an existing project.</div></div>'+
    '<div class="rd-grid">'+(mine.length?mine.map(function(d){ return RD_designCard(d); }).join(''):'<div class="empty" style="grid-column:1/-1">'+ic('layers')+'<div class="empty-title">No designs yet</div>Create your first reusable design.</div>')+'</div>';
}
function RD_screenMaster(){
  var master = RD_designs.filter(function(d){ return d.owner==='platform'; });
  return RD_pageHead('Master Library','EdumID platform templates — shared, reusable by every user, read-only.')+
    '<div class="banner info" style="margin-bottom:20px">'+ic('info')+'<div><strong>Shared platform library · Super Admin-owned · reusable by ALL users</strong>'+
    'Every design here exists to help every user — <b>Vendor, Staff Designer, Principal/Project Owner and the public store</b> can reuse a published revision. '+
    'No user can edit one; a revision is reusable as-is (immutable, BR-073) and always creates an independent project instance (W-06), never a silent re-bound. <span class="chip info">D3 resolved: Super Admin designs are vendor-reusable</span></div></div>'+
    '<div class="rd-grid">'+master.map(function(d){ return RD_designCard(d); }).join('')+'</div>';
}
function RD_screenProjects(){
  var sel = RD_projById(RD_state.projectId) || RD_projects[0];
  var rows = RD_projects.map(function(p){
    var instances = RD_instances.filter(function(i){ return i.projectId===p.id; });
    return '<tr><td class="rd-drill" data-act="rd-drill" data-type="project" data-id="'+p.id+'"><div class="cell-main">'+RD_es(p.name)+'</div><div class="cell-sub">'+RD_es(p.school)+'</div></td>'+
      '<td>'+RD_chip(p.product)+'</td><td class="num">'+RD_num(p.students)+'</td>'+
      '<td>'+RD_chip(instances.length+' instance(s)', instances.length?'success':'')+'</td>'+
      '<td><div class="row-actions"><button class="btn btn-sm '+(RD_state.projectId===p.id?'btn-tonal':'btn-outline')+'" data-act="rd-pick-project" data-id="'+p.id+'">'+(RD_state.projectId===p.id?'Selected':'Select')+'</button></div></td></tr>';
  }).join('');
  return RD_pageHead('Projects','Select a project to read its Form Settings and see compatible designs.')+
    '<div class="rd-stack"><div class="table-wrap"><table class="data"><thead><tr><th>Project</th><th>Product</th><th>Students</th><th>Instances</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="card"><div class="card-head"><div class="card-title">Form Settings · '+RD_es(sel.name)+'</div><span class="card-action chip info">'+sel.form.fields.filter(function(f){return f.enabled;}).length+' enabled / '+sel.form.fields.length+' fields</span><span class="card-action chip primary">v'+(sel.id==='PRJ-2202'?'1':'3')+' · snapshotted</span></div>'+
    '<div class="banner info" style="margin-bottom:12px">'+ic('info')+'<div>Each project retains the Form Settings <b>version</b> it was set up with. If the school later changes Form Settings, existing project designs keep their snapshot and are flagged <b>Form changed</b> — never silently re-bound (Zero-Mapping Part 9).</div></div>'+RD_formSettingsPanel(sel)+'</div></div>';
}
function RD_stepIdx(i){
  if (i.status==='Locked') return (i.proof && i.proof.printed && i.proof.printed!=='—') ? 3 : 2;
  if (i.status==='Proof Pending') return 1;
  return 0;
}
function RD_stepper(i){
  var steps = ['Configured','Proof','Locked','Printed'], cur = RD_stepIdx(i);
  return '<div class="rd-steps">'+steps.map(function(s,idx){
    var cls = idx<cur?'done':(idx===cur?'now':'');
    var conn = (idx<steps.length-1)?'<div class="rd-step-conn '+(idx<cur?'done':'')+'"></div>':'';
    return '<div class="rd-step '+cls+'"><div class="dot">'+(idx<cur?'✓':(idx+1))+'</div><span>'+s+'</span></div>'+conn;
  }).join('')+'</div>';
}
function RD_coverage(i,p){
  var classes = ['1','2','3','4','5','6','7','8'];
  var per = Math.max(1, Math.round(p.students/classes.length));
  return classes.map(function(c,idx){
    var assigned = per - (idx%3)*Math.round(per*0.05);
    var un = Math.round(per*0.06*(idx%2));
    var pct = Math.round(assigned/per*100);
    return '<div class="rd-layout-row"><span class="rd-zone">Class '+c+'</span>'+
      '<div style="flex:1"><div class="progress '+(pct>=90?'success':(pct>=70?'warn':''))+'"><span style="width:'+Math.min(100,pct)+'%"></span></div>'+
      '<div class="m-dst" style="margin-top:2px">'+RD_num(assigned)+' assigned · '+RD_num(un)+' unassigned</div></div></div>';
  }).join('');
}

function RD_screenInstances(){
  var list = RD_instances;
  if (!list.length) return RD_pageHead('Project Instances','No project design instances yet. Use a design in a project to create one.')+'<div class="empty">'+ic('clipboard')+'<div class="empty-title">Nothing here</div>Use a design from a library.</div>';
  var cards = list.map(function(i){
    var d = RD_byId(i.templateId), p = RD_projById(i.projectId);
    var srcRev = d.revisions.filter(function(r){ return r.v===i.sourceRevision; })[0] || RD_curRev(d);
    var compat = RD_compat(d, srcRev, p.form);
    var maps = (i.mappings && i.mappings.length) ? i.mappings.map(function(m){
      var fd = srcRev.fieldDefs.filter(function(x){ return x.key===m.t; })[0] || { key:m.t, label:m.t, type:'text', required:false };
      var pf = m.p ? p.form.fields.filter(function(x){ return x.key===m.p; })[0] : null;
      var st = !pf ? (fd.required?'missing':'optional-missing')
        : (fd.type==='system' ? 'system' : (pf.type!==fd.type ? 'incompatible' : 'mapped'));
      return { t:fd, pkey:m.p||'', status:st };
    }) : RD_mappings(d, srcRev, p.form);
    var assigned = i.proof ? i.proof.assigned : RD_ruleMatchCount(i.rule||{}, p);
    var unassigned = Math.max(0, p.students - assigned);
    var conflicts = i.proof ? i.proof.conflicts : (i.rule ? (RD_ruleConflict(i.rule,i.id)?24:0) : 0);
    var statusTone = i.status==='Locked'?'success':(i.status==='Proof Pending'?'warn':'info');
    var expanded = RD_state.openInst===i.id;
    return '<div class="rd-instance"><div class="card-head">'+
      '<div class="card-title">'+RD_es(i.id)+' · '+RD_es(d.name)+'</div>'+
      '<span class="card-action">'+RD_chip(i.status,statusTone)+
      '<button class="btn btn-sm btn-outline" data-act="rd-toggle-detail" data-id="'+i.id+'">'+ic(expanded?'chevronDown':'chevronRight')+' '+(expanded?'Hide details':'Details')+'</button></span></div>'+
      '<div class="rd-chain"><div class="rd-node"><b>Master '+RD_es(d.name)+'</b><span>'+RD_es(d.code)+' · rev '+i.sourceRevision+'</span></div>'+
      '<div class="rd-arrow">'+ic('arrowRight')+'</div>'+
      '<div class="rd-node"><b>Project Instance</b><span>'+RD_es(i.id)+' · own rev '+i.instanceRev+'</span></div>'+
      '<div class="rd-arrow">'+ic('arrowRight')+'</div>'+
      '<div class="rd-node"><b>Proof</b><span>'+RD_es(i.status)+'</span></div></div>'+
      RD_stepper(i)+
      '<div class="grid-12" style="margin:14px 0 2px"><div class="kpi span-4" style="padding:12px 14px"><div class="kpi-top">'+ic('users')+'Assigned</div><div class="kpi-value" style="font-size:22px">'+RD_num(assigned)+'</div></div>'+
      '<div class="kpi span-4" style="padding:12px 14px"><div class="kpi-top">'+ic('alert')+'Unassigned</div><div class="kpi-value" style="font-size:22px">'+RD_num(unassigned)+'</div></div>'+
      '<div class="kpi span-4" style="padding:12px 14px"><div class="kpi-top">'+ic('slash')+'Conflicts</div><div class="kpi-value" style="font-size:22px">'+RD_num(conflicts)+'</div></div></div>'+
      (expanded ? RD_instanceDetail(i,d,p,srcRev,compat,maps) : '')+
      '</div>';
  }).join('');
  return RD_pageHead('Project Instances','Layer 2 · each instance is an independent snapshot of a master revision, with its own mappings, rule and proof. Expand one for the full detail.')+
    '<div class="banner info" style="margin-bottom:20px">'+ic('info')+'<div><b>One design per student, no default.</b> Assignment = applicability rule match minus conflicts. A proof can only be locked when the rule is set and conflicts are zero (PRS).</div></div>'+
    '<div class="rd-stack">'+cards+'</div>';
}

/* ---------- Instance detail (expanded) ---------- */
function RD_instanceDetail(i,d,p,srcRev,compat,maps){
  var mapSel = maps.map(function(m,idx){
    var cands = ['<option value="">— not mapped —</option>'].concat(p.form.fields.filter(function(f){return f.enabled;}).map(function(f){
      var dis = (f.type!==m.t.type && m.t.type!=='system') ? ' disabled' : '';
      return '<option value="'+f.key+'"'+(m.pkey===f.key?' selected':'')+dis+'>'+RD_es(f.label)+' ('+RD_es(f.type)+')</option>';
    }));
    var srcLabel = { exact:'exact key', alias:'alias matched', manual:'manual', system:'system' }[m.src]||'exact';
    return '<div class="rd-map"><div><div class="m-src">'+RD_es(m.t.label)+' <span class="chip '+(m.t.required?'danger':'')+'" style="height:22px;font-size:11px">'+m.t.type+'</span></div>'+
      '<div class="m-dst">template field <b>'+RD_es(m.t.key)+'</b> · '+(m.t.required?'required':'optional')+' · source: '+srcLabel+'</div></div>'+
      '<div class="m-dst">'+ic('arrowRight')+'</div>'+
      '<div style="min-width:180px"><select data-rd-map="'+i.id+':'+idx+'" data-field="'+m.t.key+'" style="width:100%;height:38px;border-radius:8px;border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 10px;font-size:12.5px">'+cands.join('')+'</select>'+
      '<div class="m-dst" style="margin-top:2px">'+RD_chip(RD_MAP_LBL[m.status], RD_MAP_CHIP[m.status])+'</div></div></div>';
  }).join('');
  var ruleHtml;
  if (i.rule){
    var fldOpts = p.form.fields.filter(function(f){return f.enabled;}).map(function(f){ return '<option value="'+f.key+'"'+(i.rule.field===f.key?' selected':'')+'>'+RD_es(f.label)+'</option>'; }).join('');
    var opOpts = RD_opsFor(p.form.fields.filter(function(f){return f.key===i.rule.field;})[0]?p.form.fields.filter(function(f){return f.key===i.rule.field;})[0].type:'text').map(function(o){ return '<option'+(i.rule.op===o?' selected':'')+'>'+o+'</option>'; }).join('');
    var cnt = RD_ruleMatchCount(i.rule,p), conf = RD_ruleConflict(i.rule,i.id);
    ruleHtml = '<div class="rd-rule"><span class="card-sub">Applicability</span>'+
      '<select data-rd-rule-f="'+i.id+'" style="height:36px;border-radius:8px;border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 8px">'+fldOpts+'</select>'+
      '<select data-rd-rule-o="'+i.id+'" style="height:36px;border-radius:8px;border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 8px">'+opOpts+'</select>'+
      '<input data-rd-rule-v="'+i.id+'" value="'+RD_es(i.rule.values.join(', '))+'" style="height:36px;border-radius:8px;border:1px solid var(--outline);background:var(--surface-container-lowest);padding:0 10px;min-width:140px">'+
      '<span class="chip '+(conf?'danger':'success')+'">'+RD_num(cnt)+' / '+RD_num(p.students)+' students</span>'+
      (conf?'<span class="chip danger">'+ic('alert')+' overlaps another instance</span>':'<span class="chip success">no conflict</span>')+
      '<button class="btn btn-sm btn-outline" data-act="rd-rule-apply" data-id="'+i.id+'">'+ic('check')+'Apply</button></div>';
  } else {
    ruleHtml = '<button class="btn btn-sm btn-outline" data-act="rd-addrule" data-id="'+i.id+'">'+ic('plus')+'Add applicability rule</button>';
  }
  var proofHtml = '';
  if (i.status==='Locked' && i.proof){
    proofHtml = '<div class="card" style="margin-top:12px"><div class="card-head"><div class="card-title">Locked proof (rev '+i.proof.rev+')</div><span class="card-action chip success">PRINT SOURCE</span></div>'+
      '<div class="kv"><dt>Generated</dt><dd>'+i.proof.generated+'</dd><dt>Batch</dt><dd>'+RD_es(i.proof.batch)+'</dd><dt>Cards</dt><dd>'+RD_num(i.proof.cards)+'</dd><dt>Printed</dt><dd>'+i.proof.printed+'</dd><dt>Reprints</dt><dd>'+i.proof.reprinted+'</dd></div>'+
      '<div style="margin-top:12px"><button class="btn btn-sm btn-outline" data-act="rd-reprint" data-id="'+i.id+'">'+ic('refresh')+'Request reprint</button> <button class="btn btn-sm btn-primary" data-act="rd-goto-print" data-id="'+i.id+'">'+ic('printer')+'Send to print queue</button></div></div>';
  } else {
    proofHtml = '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm btn-primary" data-act="rd-genproof" data-id="'+i.id+'">'+ic('zap')+'Generate proof</button>'+
      '<button class="btn btn-sm btn-outline" data-act="rd-lock" data-id="'+i.id+'">'+ic('lock')+'Lock proof</button></div>'+
      '<div class="card-sub" style="margin-top:6px">Proof becomes the immutable print source after lock. Lock requires a rule and zero conflicts.</div>';
  }
  var revHtml = (i.revLog||[]).map(function(l){ return '<div class="tl-item"><div class="tl-dot '+(l.note.indexOf('lock')>=0?'success':'')+'"></div><div class="tl-title">rev '+l.v+' · '+l.at+'</div><div class="tl-meta">'+RD_es(l.note)+'</div></div>'; }).join('');
  return '<div style="margin-top:16px;border-top:1px solid var(--outline-variant);padding-top:16px">'+
    '<div class="card-head"><div class="card-title">Field mapping · '+RD_es(d.name)+' rev '+i.sourceRevision+' → '+RD_es(p.name)+'</div><span class="card-action chip '+(compat.grade==='fully'?'success':(compat.grade==='partial'?'warn':'danger'))+'">'+RD_GRADE_LBL[compat.grade]+'</span></div>'+
    mapSel+'<div style="margin-top:14px">'+ruleHtml+'</div>'+
    proofHtml+
    '<div class="card" style="margin-top:14px"><div class="card-head"><div class="card-title">Assignment coverage by class</div><span class="card-action chip info">'+RD_num(p.students)+' students</span></div>'+RD_coverage(i,p)+'</div>'+
    '<div class="grid-12" style="margin-top:14px"><div class="span-6"><div class="card-head"><div class="card-title">Instance revision log</div></div><div class="timeline">'+revHtml+'</div></div>'+
    '<div class="span-6"><div class="card-head"><div class="card-title">Source template revisions</div></div><div class="timeline">'+d.revisions.slice().reverse().map(function(r){ return '<div class="tl-item"><div class="tl-dot '+(r.status==='Published'?'success':'')+'"></div><div class="tl-title">v'+r.v+' · '+r.status+'</div><div class="tl-meta">'+RD_es(r.created)+' — '+RD_es(r.log||'no change note')+' · '+r.fieldDefs.length+' fields</div></div>'; }).join('')+'</div></div></div>'+
    RD_traceRef([{t:'W-06', d:'Project instances — each an independent snapshot of a master revision (own mappings, rule, proof)'},{t:'ST-3', d:'Project design instance state machine (v2.0 ch32) — Draft → Mapped → Proofed → Locked'},{t:'ST-6', d:'Project proof status / proof versions (v2.0 ch32)'},{t:'DT-12.1→12.8', d:'Field mapping — Auto map all (A-13) → Needs attention → choose field (A-14) → Confirm mapping (A-15)'},{t:'DT-18.1→18.8', d:'Assignment — Save applicability rule (A-20) → Check conflicts (A-21) → resolve → one design per student, no default'},{t:'DT-14.1→14.10', d:'Proof — Generate (A-27) → Submit for review (A-28) → Approve proof (A-30) → Lock = immutable print source'}])+RD_v2Note()+
    '</div>';
}
function RD_screenCompat(){
  var proj = RD_projById(RD_state.projectId) || RD_projects[0];
  var counts = { fully:0, partial:0, incompatible:0 };
  var graded = RD_designs.map(function(d){
    var rev = RD_curRev(d);
    var c = RD_compat(d, rev, proj.form);
    counts[c.grade]++;
    return { d:d, rev:rev, c:c };
  });
  var filter = RD_state.compatFilter;
  var shown = graded.filter(function(g){ return !filter || g.c.grade===filter; });
  var cards = shown.map(function(g){
    var d=g.d, rev=g.rev, c=g.c;
    var revs = d.revisions.map(function(r){ return RD_chip('v'+r.v, r.status==='Published'?'success':'')+' '+RD_chip(r.status==='Published'?'Published':r.status); }).join(' ');
    return '<div class="rd-card rd-drill" data-act="rd-drill" data-type="compat" data-id="'+RD_es(d.id)+'"><div class="rd-thumb" style="background:'+RD_es(d.tint)+'14">'+RD_mockCard(d)+'</div>'+
      '<div class="rd-body"><div class="rd-name">'+RD_es(d.name)+'</div>'+
      '<div class="rd-meta">'+RD_chip(d.owner==='platform'?'Master':'Mine', d.owner==='platform'?'primary':'')+RD_chip('rev '+rev.v)+RD_gradeChip(c)+'</div>'+
      '<div class="card-sub" style="margin-top:4px">'+RD_es(c.matched.length)+' fields matched'+(c.missingReq.length?' · '+RD_es(c.missingReq.join(', '))+' required missing':'')+(c.missingOpt.length?' · '+RD_es(c.missingOpt.join(', '))+' optional':'')+'</div>'+
      '<div style="margin-top:6px">'+revs+'</div></div>'+
      '<div class="rd-actions"><button class="btn '+(c.grade==='incompatible'?'btn-outline disabled'+(c.grade==='incompatible'?'':'') :'btn-primary')+'" data-act="rd-use" data-id="'+d.id+'" '+(c.grade==='incompatible'?'disabled':'')+'>'+ic('layers')+'Use in project</button></div></div>';
  }).join('');
  return RD_pageHead('Compatibility Engine','Grades each published design revision against the selected project\u2019s Form Settings (Ready / Review / Blocked, VDP spec ch10).',
      '<select data-rd="compatFilter" aria-label="Filter by grade" style="height:42px;border-radius:999px;border:1px solid var(--outline);padding:0 14px;background:var(--surface-container-lowest)">'+
      '<option value="">All states</option><option value="fully"'+((filter==='fully')?' selected':'')+'>Ready (fully compatible)</option><option value="partial"'+((filter==='partial')?' selected':'')+'>Review (partially compatible)</option><option value="incompatible"'+((filter==='incompatible')?' selected':'')+'>Blocked (incompatible)</option></select>')+
    '<div class="grid-12" style="margin-bottom:20px"><div class="kpi span-4"><div class="kpi-top">'+ic('checkCircle')+'Ready</div><div class="kpi-value num">'+counts.fully+'</div></div>'+
    '<div class="kpi span-4"><div class="kpi-top">'+ic('alert')+'Review</div><div class="kpi-value num">'+counts.partial+'</div></div>'+
    '<div class="kpi span-4"><div class="kpi-top">'+ic('slash')+'Blocked</div><div class="kpi-value num">'+counts.incompatible+'</div></div></div>'+
    RD_projectPicker()+'<div class="rd-grid">'+cards+'</div>'+RD_decisionTable();
}
function RD_screenAuto(){
  var proj = RD_projById(RD_state.projectId) || RD_projects[0];
  var rows = RD_autoLayout(proj).map(function(r){
    return '<div class="rd-layout-row"><span class="rd-zone">'+RD_es(r.zone)+'</span><div>'+RD_es(r.el)+'</div></div>';
  }).join('');
  return RD_pageHead('Auto Data Builder','Generates a suggested card layout from the project\u2019s Form Settings. The result opens in the inbuilt designer (vue-fabric-editor) as an editable draft.')+
    '<div class="rd-stack">'+
    '<div class="card"><div class="card-head"><div class="card-title">Suggested layout · '+RD_es(proj.name)+'</div><span class="card-action chip primary">Editable in designer</span></div>'+rows+
    '<div style="margin-top:14px"><button class="btn btn-primary" data-act="rd-auto-open">'+ic('edit')+'Open in designer as draft</button></div></div>'+
    '<div class="card"><div class="card-head"><div class="card-title">Layout rules applied</div></div><div class="banner success">'+ic('checkCircle')+'<div>School header · photo cropped 1:1 · long names auto-fit + wrap · QR from verification token · print-safe margins (3 mm bleed) · no element overlap.</div></div></div>'+
    '</div>';
}

/* ---------- Compatibility Matrix (all designs x all projects) ---------- */
function RD_screenMatrix(){
  var head = '<tr><th style="min-width:150px">Design</th>' + RD_projects.map(function(p){ return '<th>'+RD_es(p.name.split(' ').slice(0,3).join(' '))+'</th>'; }).join('') + '</tr>';
  var rows = RD_designs.map(function(d){
    var rev = RD_curRev(d);
    var cells = RD_projects.map(function(p){
      var c = RD_compat(d, rev, p.form);
      var miss = c.missingReq.length ? '<div class="cell-sub">- '+RD_es(c.missingReq.join(', '))+'</div>' : (c.missingOpt.length ? '<div class="cell-sub">- '+RD_es(c.missingOpt.join(', '))+' (opt)</div>' : '');
      return '<td>'+RD_gradeChip(c)+miss+'</td>';
    }).join('');
    return '<tr><td><div class="cell-main">'+RD_es(d.name)+'</div><div class="cell-sub">'+RD_es(d.code)+' · rev '+rev.v+' · '+RD_es(d.category)+'</div></td>'+cells+'</tr>';
  }).join('');
  return RD_pageHead('Compatibility Matrix','Every published design graded against every project’s Form Settings — a single view of cross-project reusability.',
    '<button class="btn btn-outline" data-act="rd-goto-compat">'+ic('target')+'Open engine</button>')+
    '<div class="table-wrap"><table class="data"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>'+
    '<div style="margin-top:16px" class="banner info">'+ic('info')+'<div><b>How to read:</b> Fully = every required template field maps to an enabled project field (same type). Partial = only optional fields are unavailable. Incompatible = a required field is missing or type-mismatched — the design is hidden from that project’s selection (M3).</div></div>';
}

/* ---------- Data Model (proposed) — developer-ready, per spec section 19 ---------- */
function RD_screenDataModel(){
  var tables = [
    { name:'reusable_designs', desc:'Layer 1 · a reusable design identity', cols:[['id','uuid PK'],['code','text UNIQUE'],['name','text'],['owner_type','enum platform|vendor'],['owner_id','uuid'],['category','text'],['product','text'],['card_w_mm','numeric'],['card_h_mm','numeric'],['orientation','enum landscape|portrait'],['front_back','enum front|back|both'],['status','enum draft|published|archived'],['published_at','timestamptz'],['tenant_scope','uuid null']] },
    { name:'reusable_design_revisions', desc:'Layer 1 · immutable published revisions (BR-073)', cols:[['id','uuid PK'],['design_id','uuid FK'],['revision','int'],['status','enum draft|published|archived'],['design_json','jsonb'],['field_defs','jsonb'],['created_at','timestamptz'],['created_by','uuid']] },
    { name:'project_design_instances', desc:'Layer 2 · snapshot of a master revision for one project', cols:[['id','uuid PK'],['project_id','uuid FK'],['template_design_id','uuid FK'],['source_revision','int'],['instance_revision','int'],['status','enum configured|proof_pending|proof_locked'],['form_settings_snapshot','jsonb'],['applicability','jsonb'],['created_at','timestamptz']] },
    { name:'project_field_mappings', desc:'Layer 2 · stable field-ID mapping + alias + source', cols:[['id','uuid PK'],['instance_id','uuid FK'],['template_field_key','text'],['project_field_key','text'],['match_source','enum exact|alias|manual|system'],['status','enum mapped|missing|type_mismatch']] },
    { name:'design_assignment_rules', desc:'Layer 2/3 · applicability + conflict detection', cols:[['id','uuid PK'],['instance_id','uuid FK'],['conditions','jsonb'],['logic','enum and|or'],['conflict_detected','bool'],['assigned_count','int'],['unassigned_count','int']] },
    { name:'project_proof_revisions', desc:'Layer 3 · immutable locked proofs (print source)', cols:[['id','uuid PK'],['instance_id','uuid FK'],['revision','int'],['status','enum generated|locked|printed|reprinted'],['proof_json','jsonb'],['data_ref','jsonb'],['card_count','int'],['batch_no','text'],['locked_at','timestamptz']] },
    { name:'global_field_registry', desc:'Zero-Mapping · ONE source of field identity', cols:[['field_id','text PK'],['label_en','text'],['label_hi','text'],['field_type','enum text|number|date|photo|enum'],['aliases','jsonb'],['sensitivity','enum standard|sensitive'],['source','enum global|system|derived'],['available_in','jsonb'],['max_length','int'],['req','bool'],['active','bool']] },
    { name:'project_field_aliases', desc:'CSV/import · header text → canonical field_id', cols:[['id','uuid PK'],['project_id','uuid FK'],['csv_header','text'],['field_id','text FK'],['match_kind','enum exact|alias|manual|system']] },
    { name:'form_settings_versions', desc:'Zero-Mapping · per-project snapshot (Part 9)', cols:[['id','uuid PK'],['project_id','uuid FK'],['version','int'],['form_json','jsonb'],['is_current','bool'],['snapshotted_at','timestamptz']] },
    { name:'template_gallery_meta', desc:'Gallery · favourite / recommended / recently used', cols:[['design_id','uuid FK'],['project_type','text'],['fav','bool'],['recommended','bool'],['last_used_at','timestamptz'],['use_count','int']] },
    { name:'template_rules', desc:'Rule builder · applicability conditions (RDL-011..013)', cols:[['id','uuid PK'],['instance_id','uuid FK'],['condition_type','text'],['field_id','text FK'],['operator','text'],['value','text'],['logic','enum and|or']] },
    { name:'assignment_coverage', desc:'Rule result · per-class/per-record assignment', cols:[['id','uuid PK'],['instance_id','uuid FK'],['scope_key','text'],['matched','int'],['explicit','int'],['unassigned','int'],['conflict','int']] },
    { name:'print_batches', desc:'Print · batch + QC + release', cols:[['id','uuid PK'],['proof_id','uuid FK'],['batch_no','text'],['status','enum created|qced|released|printed'],['sheet_count','int'],['card_count','int'],['qced_by','uuid'],['released_at','timestamptz'],['checksum','text']] },
    { name:'print_sheets', desc:'Print · A4 imposition (3mm bleed + cut marks)', cols:[['id','uuid PK'],['batch_id','uuid FK'],['sheet_no','int'],['cell_map','jsonb'],['side','enum front|back']] },
    { name:'change_requests', desc:'Change control · post-lock correction (A-32/33)', cols:[['id','uuid PK'],['proof_id','uuid FK'],['raised_by','uuid'],['reason','text'],['status','enum raised|approved|rejected'],['decision_by','uuid'],['decision_at','timestamptz'],['new_proof_rev','int']] },
    { name:'proof_checksums', desc:'Render Core (DV1) · byte-identical guarantee', cols:[['proof_id','uuid FK'],['core_version','text'],['render_hash','text'],['data_ref_hash','text'],['validated_at','timestamptz']] },
    { name:'design_permissions', desc:'ABAC · role → capability grant', cols:[['role','text'],['capability','text'],['scope','enum all|own|project|none'],['granted','bool']] },
    { name:'validation_runs', desc:'QA · VAL-E/W log per proof/instance', cols:[['id','uuid PK'],['target_type','enum instance|proof|batch'],['target_id','uuid'],['code','text'],['severity','enum error|warn'],['result','enum pass|fail'],['run_at','timestamptz']] },
    { name:'job_queue', desc:'Background workers · bulk assignment / render / print', cols:[['id','uuid PK'],['job_type','text'],['payload','jsonb'],['status','enum queued|running|done|failed'],['retries','int'],['worker','text'],['started_at','timestamptz'],['finished_at','timestamptz']] }
  ];
  var cards = tables.map(function(t){
    var rows = t.cols.map(function(c){ return '<tr><td><code style="font-family:var(--mono);font-size:12.5px">'+c[0]+'</code></td><td class="cell-sub">'+c[1]+'</td></tr>'; }).join('');
    return '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">'+t.name+'</div><span class="card-action chip info">'+t.cols.length+' cols</span></div><div class="card-sub" style="margin-bottom:10px">'+t.desc+'</div><div class="table-wrap"><table class="data" style="min-width:0"><tbody>'+rows+'</tbody></table></div></div>';
  }).join('');
  var endpoints = [
    ['POST','/api/designs','Main Vendor','Create master design (Layer 1)'],
    ['POST','/api/designs/:id/revisions','Vendor / Designer','New revision → publish (freeze BR-073)'],
    ['GET','/api/designs','all','List — tenant-scoped (S2/S10)'],
    ['POST','/api/projects/:pid/instances','Principal','Use design in project (snapshot rev)'],
    ['PUT','/api/instances/:id/mappings','Principal','Field map (stable field_id)'],
    ['POST','/api/instances/:id/proofs','Principal','Generate proof (render core DV1)'],
    ['POST','/api/proofs/:id/lock','Principal','Lock proof — immutable (RDL-013 gate)'],
    ['POST','/api/batches','Production Manager','Create print batch'],
    ['POST','/api/batches/:id/release','Production Manager','Release to production (print gate)'],
    ['POST','/api/designs/:id/change-requests','Vendor / Principal','Raise CR (A-32, MSG-47)'],
    ['POST','/api/change-requests/:id/decide','Super Admin / Vendor','Approve/reject (A-33, MSG-48)'],
    ['POST','/api/jobs','system','Background worker (bulk assign / render / print)']
  ];
  var erows = endpoints.map(function(e){ return '<tr><td><span class="rd-badge ok" style="font-size:10px">'+e[0]+'</span></td><td><code style="font-family:var(--mono);font-size:12px">'+e[1]+'</code></td><td class="cell-sub">'+e[2]+'</td><td class="cell-sub">'+e[3]+'</td></tr>'; }).join('');
  return RD_pageHead('Data Model (proposed)','PostgreSQL + JSONB tables + endpoint contract the 3-layer architecture needs (spec §19). Shown for the owner’s approval — not implemented.')+
    '<div class="banner warn" style="margin-bottom:20px">'+ic('alert')+'<div><b>Decision D2 pending</b> — these are PROPOSED. Confirm new tables vs. extending existing project/design tables before any backend work. Schema change = migration.</div></div>'+cards+
    '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Endpoint contract (proposed)</div><span class="card-action chip info">'+endpoints.length+' routes</span></div><div class="card-sub" style="margin-bottom:10px">The NestJS design/VDP module (currently zero modules) must expose these. Permission = ABAC, never menu-only.</div><div class="table-wrap"><table class="data" style="min-width:0"><tbody>'+erows+'</tbody></table></div></div>'+
    '<div class="banner info">'+ic('info')+'<div><b>Background workers:</b> bulk assignment, proof render and print-file generation are <b>job-queue</b> jobs (<code>job_queue</code>), not request-time work — a 1,200-card proof never blocks the UI. Status queued→running→done|failed with retries and a worker tag.</div></div>';
}

/* ---------- Permissions (PRS §9) ---------- */
function RD_screenPerms(){
  var caps = ['Create design','Publish (frozen)','Edit master','Use in project','Map fields','Set applicability','Generate proof','Lock proof','Reprint','Archive'];
  var rows = [
    { r:'Super Admin', s:['1','1','1','1','1','1','1','1','1','1'], note:'Platform master + full override' },
    { r:'Admin', s:['0','0','0','0','0','0','0','0','1','0'], note:'Read-only catalogue; reprint approvals' },
    { r:'Main Vendor', s:['1','1','1','0','0','0','0','0','1','1'], note:'Owns My Design Library; reprint + archive' },
    { r:'Sub Vendor', s:['1','0','0','0','0','0','0','0','0','0'], note:'Own designs only, draft scope' },
    { r:'Production Manager', s:['0','0','0','0','0','0','0','0','1','0'], note:'Print queue + reprint execution' },
    { r:'Designer (staff)', s:['1','0','1','0','1','0','0','0','0','0'], note:'Edit assigned designs, map fields' },
    { r:'Principal / Vice Principal', s:['0','0','0','1','1','1','1','1','0','0'], note:'Select, assign, validate, lock proof' },
    { r:'Teacher / Parent', s:['0','0','0','0','0','0','0','0','1','0'], note:'View card, request reprint' }
  ];
  var head = '<tr><th style="min-width:170px">Role</th>' + caps.map(function(c){ return '<th>'+c+'</th>'; }).join('') + '<th>Notes</th></tr>';
  var body = rows.map(function(row){
    var cells = row.s.map(function(v){ return '<td style="text-align:center">'+(v==='1'?'<span class="chip success" style="height:22px;font-size:11px">✓</span>':'<span class="chip" style="height:22px;font-size:11px">—</span>')+'</td>'; }).join('');
    return '<tr><td><div class="cell-main">'+row.r+'</div></td>'+cells+'<td class="cell-sub">'+row.note+'</td></tr>';
  }).join('');
  return RD_pageHead('Permissions (PRS §9)','Who can do what in the reusable design layer. Source of truth: 05_USER_ROLES_PERMISSIONS.md §9 — the UI must not offer an action a role is not granted.')+
    '<div class="table-wrap"><table class="data"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>'+
    '<div class="banner info" style="margin-top:16px">'+ic('info')+'<div><b>M3/M1 boundary:</b> Super Admin + Main Vendor own the reusable library (Layer 1). Principal/Vice Principal consume it (Layer 2-3) — they never edit a master design, only configure a project instance.</div></div>';
}

/* ---------- Render Core (DV1) — deterministic render pipeline ---------- */
function RD_hash(s){ var h=2166136261; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return ('0000000'+(h>>>0).toString(16)).slice(-8); }
function RD_screenRenderCore(){
  var core='RDL-CORE-1.0';
  var d=RD_designs[0], rev=RD_curRev(d)||d.revisions[0];
  var front=RD_cardRender(d,rev,RD_SAMPLE);
  var alt=RD_cardRender(d,rev,{full_name:'Priyanshi Sharma',father_name:'Amit Sharma',admission_no:'ADM-2026-0191',class:'7',section:'B',blood_group:'O+',dob:'02 May 2013',qr_token:'EDUM-7B-0191'});
  var h1=RD_hash(front), h2=RD_hash(front), h3=RD_hash(front), ha=RD_hash(alt);
  var steps=[['Resolve field registry','canonical field_id + alias — one source (DV1)'],['Bind project data','mappings template→project, snapshot Form Settings'],['Auto-layout + text fit','mode + min font + safe zone; overflow flagged (DV4)'],['Validate','VAL-E01..08 / W01..04; errors gate the lock'],['Emit artifact + checksum','proof_json + render hash stamped '+core]];
  var pipe=steps.map(function(s,i){ return '<div class="rd-step done"><div class="dot">'+(i+1)+'</div><span>'+s[0]+' <span style="font-weight:400;color:var(--on-surface-variant)">— '+s[1]+'</span></span></div>'+(i<steps.length-1?'<div class="rd-step-conn done"></div>':''); }).join('');
  var chip='<code style="font-family:var(--mono);font-size:12px;background:var(--surface-container-high);padding:2px 6px;border-radius:4px">'+h1+'</code>';
  return RD_pageHead('Render Core (DV1)','One deterministic render core — preview, proof and print MUST be byte-identical (spec ch21 / §DV1).')+
    '<div class="banner info" style="margin-bottom:18px">'+ic('zap')+'<div><b>Determinism contract:</b> the same registry + bindings + layout produce the same artifact every time. No screen can drift because there is one <code>render(core, data)</code> entry point — core version <b>'+core+'</b>.</div></div>'+
    '<div style="padding:14px 0 4px">'+pipe+'</div>'+
    '<div class="grid-12" style="margin-top:18px">'+
      '<div class="span-4"><div class="card"><div class="card-head"><div class="card-title">Preview</div><span class="card-action chip info">'+chip+'</span></div><div class="card-sub" style="margin-bottom:10px">Designer canvas · live bind</div>'+RD_cardRender(d,rev,RD_SAMPLE)+'</div></div>'+
      '<div class="span-4"><div class="card"><div class="card-head"><div class="card-title">Proof</div><span class="card-action chip success">'+chip+'</span></div><div class="card-sub" style="margin-bottom:10px">Locked proof · print source</div>'+RD_cardRender(d,rev,RD_SAMPLE)+'</div></div>'+
      '<div class="span-4"><div class="card"><div class="card-head"><div class="card-title">Print</div><span class="card-action chip success">'+chip+'</span></div><div class="card-sub" style="margin-bottom:10px">Batch file · same core</div>'+RD_cardRender(d,rev,RD_SAMPLE)+'</div></div>'+
    '</div>'+
    '<div class="banner" style="margin-top:16px">'+ic('check')+'<div><b>Identical hash across all three</b> ('+h1+' = '+h2+' = '+h3+') — proof and print reuse the exact preview render. Change one bound value and the hash changes (<code>'+ha+'</code> for Priyanshi Sharma), so drift or tampering is caught at the checksum gate.</div></div>';
}
/* ---------- Auto Layout Engine (DV4) ---------- */
function RD_screenAutoLayout(){
  var modes=[['M1','Manual','Fixed coordinates — designer places every text/photo (legacy default)','mode 1'],['M2','Auto-fit','Scale text to fit its zone; shrink to 6pt min then flag overflow','mode 2'],['M3','Auto-wrap','Flow overflowing text to the next empty zone on the card','mode 3'],['M4','Column balance','Distribute lines evenly across 2-3 columns (multi-column cards)','mode 4'],['M5','Shrink-to-fit + min','Auto-size + keep legible min size; overlap detection (VAL-E08)','mode 5']];
  var cards=modes.map(function(m){ return '<div class="mode"><b>'+m[0]+' · '+m[1]+'</b><div class="mdesc">'+m[2]+'</div><div class="mdesc" style="margin-top:6px"><span class="rd-badge ok">'+m[3]+'</span></div></div>'; }).join('');
  var long='प्रियदर्शिनी शर्मा';
  return RD_pageHead('Auto Layout Engine (DV4)','How variable text flows on the card — auto-fit, wrap, balance, overlap detection (spec ch9 / §DV4).')+
    '<div class="banner info" style="margin-bottom:18px">'+ic('info')+'<div><b>Auto layout contract:</b> 3&nbsp;mm margin, 3&nbsp;mm bleed, 2&nbsp;mm safe-zone inset, min font 6&nbsp;pt. Text must never cross the safe zone and two live fields must never overlap — both are VAL-E08 failures.</div></div>'+
    '<div class="rd-mode">'+cards+'</div>'+
    '<div class="grid-12" style="margin-top:18px"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Mode 2 · Auto-fit (scale)</div></div>'+
      '<div class="card-sub" style="margin-bottom:8px">Long Indic name fits the box — scaled, min 6pt respected</div>'+
      '<div style="border:1px dashed var(--outline-variant);border-radius:6px;padding:8px;text-align:center;font-size:12.5px;font-weight:600;background:var(--surface-container-lowest)">'+long+'<div class="cell-sub" style="margin-top:2px;font-size:10.5px">scale 0.92 · fits · <span class="rd-badge ok">PASS</span></div></div>'+
    '</div></div><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Mode 1 · Manual (fixed)</div></div>'+
      '<div class="card-sub" style="margin-bottom:8px">Same name in a fixed 12pt slot — overflows, flagged</div>'+
      '<div style="border:1px solid var(--danger);border-radius:6px;padding:8px;text-align:center;font-size:12.5px;font-weight:600;background:var(--surface-container-lowest);overflow:hidden;white-space:nowrap">'+long+'<div class="cell-sub" style="margin-top:2px;font-size:10.5px"><span class="rd-badge bad">overflow · VAL-E08 · FAIL</span></div></div>'+
    '</div></div></div>'+
    '<div class="banner" style="margin-top:16px">'+ic('alert')+'<div><b>Overlap rule:</b> auto layout re-flows on every edit; two fields resolving to the same zone is a hard error, never a silent overlap. The designer picks a mode per zone (ch9).</div></div>';
}
/* ---------- QA Pack (ch29) ---------- */
function RD_screenQA(){
  var checks=[['S1','No cross-campus data leak','PASS','PRS C22 — each campus independent; per-project scope'],['S2','Vendor sees own designs only (tenant scope)','PASS','owner_id enforced on master library'],['S3','No implicit default design','PASS','RDL-012 — explicit assignment only'],['S4','Exactly one design per record (UNIQUE)','PASS','RDL-013 — conflict blocks lock'],['S5','Locked proof immutable','PASS','Change control — post-lock = CR only'],['S6','QR never carries sensitive data','PASS','blood_group excluded from QR (ch28.10)'],['S7','Print gate blocks un-locked batches','PASS','Print Engine gate rows'],['S8','Form Settings snapshot retained','PASS','Projects screen version chip'],['S9','Field registry single source (zero-mapping)','PASS','Field Registry — one registry feeds all'],['S10','Indic text fits — no clipping','WARN','Auto-fit demo; needs device font-metric pass']];
  var rows=checks.map(function(c){ return '<div class="gate-row"><span class="rd-badge '+(c[2]==='PASS'?'ok':'warn')+'">'+c[2]+'</span><div style="flex:1"><b>'+c[0]+'</b> · '+c[1]+'<div class="cell-sub">'+c[3]+'</div></div></div>'; }).join('');
  var e2e=[['E2E-1','Create master design → publish (freeze) → use in project','Covered — revision history + use-in-project'],['E2E-2','Select design → auto-assign by rule → conflict → resolve → lock proof','Covered — rules + proof lock'],['E2E-3','Print batch → QC → release to PM','Covered — print engine + release'],['E2E-4','Post-lock change request → approve → new proof version','Covered — change control'],['E2E-5','CSV import → alias resolve → map → build','Covered — zero-mapping CSV'],['E2E-6','Reprint after re-release (checksum gate)','Covered — print gate checksum']];
  var erows=e2e.map(function(e){ return '<tr><td><code style="font-family:var(--mono)">'+e[0]+'</code></td><td>'+e[1]+'</td><td class="cell-sub">'+e[2]+'</td></tr>'; }).join('');
  return RD_pageHead('QA Pack','Scope-isolation + end-to-end acceptance criteria for the reusable design layer (v1.0 ch29; v2.0 ch36 traceability). Each row is a testable acceptance criterion, not a description.')+
    '<div class="banner warn" style="margin-bottom:18px">'+ic('alert')+'<div><b>Prototype scope:</b> status here = what this mock demonstrates. The build-time QA suite (S1–S10 + E2E-1..6) is a separate artifact the real console must satisfy.</div></div>'+
    '<div class="rd-gate">'+rows+'</div>'+
    '<div class="card" style="margin-top:18px"><div class="card-head"><div class="card-title">End-to-end traces</div><span class="card-action chip info">E2E-1..6</span></div><div class="table-wrap"><table class="data" style="min-width:0"><tbody>'+erows+'</tbody></table></div></div>'+
    RD_v2Coverage();
}
/* VDP Spec v2.0 ch36 — traceability coverage of the drill-down layer */
function RD_v2Coverage(){
  var items=[
    ['RDL-001..022','22 reusable-design requirements (ch36.1)', 'Coverage map in ch36.2; drill-down layer adds step-level traces'],
    ['Q27..Q53','27 scenario queries (v2.0 ch36.3)','Query the spec like an API — e.g. "which actions can PM take?"'],
    ['S11..S16','6 new scenarios (v2.0 ch36.4)','Drill-down + state machine walkthroughs'],
    ['E8..E11','4 new end-to-end traces (v2.0 ch36.5)','Full-path acceptance across designer→print'],
    ['DT-1..31','Trace maps ch23 (ch1-27 unchanged)','Now step-level: DT-1.1..1.8, DT-12.1..12.8, DT-13.1..13.7, DT-14.1..14.10, DT-16.1..16.8, DT-18.1..18.8, DT-25.1..25.13, DT-29.1..29.8'],
    ['DoD additions','Definition-of-Done rows (v2.0 ch36.6)','Phase acceptance matrix + state machine + decision-table coverage']
  ];
  return '<div class="card" style="margin-top:18px"><div class="card-head"><div class="card-title">v2.0 traceability coverage</div><span class="card-action chip info">ch36</span></div>'+
    '<div class="table-wrap"><table class="data" style="min-width:0"><thead><tr><th>Identifier</th><th>What</th><th>Where</th></tr></thead><tbody>'+
    items.map(function(x){ return '<tr><td><code style="font-family:var(--mono)">'+x[0]+'</code></td><td>'+RD_es(x[1])+'</td><td class="cell-sub">'+RD_es(x[2])+'</td></tr>'; }).join('')+'</tbody></table></div></div>';
}
/* ---------- Open Decisions (ch30) ---------- */
function RD_screenDecisions(){
  var items=[
    {id:'#1',t:'Unlock Verified/Locked proofs only via approved correction request',st:'Open',n:'A-32/33 + MSG-47/48 flow prototyped; owner to confirm approval chain.'},
    {id:'#2',t:'Teacher surface — web vs native app',st:'Open',n:'Supplied draft says native app; Blueprint ch30 flags web + mobile-web. Confirm.'},
    {id:'#3',t:'Student login for minors',st:'Open',n:'Parent-linked access with guardian consent. Confirm.'},
    {id:'#4',t:'Operator surface — tablet vs mobile',st:'Open',n:'Blueprint says Operator tablet; our mobile console exists. Resolve surface.'},
    {id:'#5',t:'Super Admin / Main Vendor proof action permission-gated',st:'Adopted',n:'Permissions tab — granted per role.'},
    {id:'#6',t:'Sub Vendor search-leak guards S1/S2/S10 (data layer, not menu hide)',st:'Open',n:'Scope must be enforced in queries, not just UI hiding.'},
    {id:'#7',t:'No priority / no implicit default / exactly-one design (RDL-011..013)',st:'Adopted',n:'Corrected 29 Nov 2026 — rule builder reflects it.'},
    {id:'#8',t:'Flutter framework gate',st:'Open',n:'Doc claims approved; RESEARCH_VDP_SYSTEM G1/C5 records TBD — not a gate (D1).'}
  ];
  var rows=items.map(function(x){ return '<div class="gate-row"><span class="rd-badge '+(x.st==='Adopted'?'ok':'warn')+'">'+x.st+'</span><div style="flex:1"><b>'+x.id+'</b> · '+x.t+'<div class="cell-sub">'+x.n+'</div></div></div>'; }).join('');
  return RD_pageHead('Open Decisions (ch30)','Decisions the specs themselves flag as unresolved — confirm each before building the real console.')+
    '<div class="banner warn" style="margin-bottom:18px">'+ic('alert')+'<div><b>These are NOT auto-approved.</b> Every open decision needs an owner sign-off; the prototype shows a proposed flow, it does not decide the product.</div></div>'+
    '<div class="rd-gate">'+rows+'</div>';
}
/* ---------- Permission Matrix 16×22 (ch25) ---------- */
function RD_screenMatAll(){
  var roles=['Super Admin','Admin','Primary Owner','Main Vendor','Sub Vendor','Staff Designer','Production Manager','Operator','Accountant','Principal','Vice Principal','Teacher','Field Exec','Student','Parent','Driver'];
  var mods=['Dashboard','Students','ID Cards','Design Library','Proofs','Print','Batches','Reports','Finance','Orders','Delivery','Settings','Permissions','Audit','Notifications','Support Tickets','E-commerce','Attendance','Fees','Transport','Change Control','Gallery'];
  var M={
    'Super Admin':['1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1'],
    'Admin':['1','1','1','0','0','0','0','1','1','1','1','1','0','1','1','1','0','1','1','1','0','0'],
    'Primary Owner':['1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1'],
    'Main Vendor':['1','0','1','1','1','1','1','1','0','0','0','0','0','0','1','0','0','0','0','0','1','1'],
    'Sub Vendor':['1','0','0','1','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0'],
    'Staff Designer':['1','0','1','1','1','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','1','1'],
    'Production Manager':['1','0','0','0','1','1','1','0','0','0','0','0','0','0','1','0','0','0','0','0','0','0'],
    'Operator':['1','0','0','0','1','1','1','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0'],
    'Accountant':['1','1','0','0','0','0','0','1','1','1','0','0','0','1','0','0','0','0','1','0','0','0'],
    'Principal':['1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','1','0','1','1','1','1','1'],
    'Vice Principal':['1','1','1','1','1','1','1','0','0','0','0','1','0','0','1','1','0','1','0','1','1','1'],
    'Teacher':['1','1','0','0','0','0','0','0','0','0','0','0','0','0','1','1','0','1','0','1','0','0'],
    'Field Exec':['1','1','0','0','0','0','0','0','0','0','1','0','0','0','1','0','0','0','0','0','0','0'],
    'Student':['0','1','0','0','0','0','0','0','0','0','0','0','0','0','0','1','0','0','0','0','0','0'],
    'Parent':['1','1','1','0','0','0','0','0','0','0','0','0','0','0','1','1','0','0','0','0','0','0'],
    'Driver':['1','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0','0']
  };
  var head='<tr><th style="min-width:140px">Module</th>'+roles.map(function(r){ return '<th>'+r.replace(' ','<br>')+'</th>'; }).join('')+'</tr>';
  var body=mods.map(function(m,mi){
    var cells=roles.map(function(r){ var v=M[r][mi]; return '<td style="text-align:center">'+(v==='1'?'<span class="chip success" style="height:20px;font-size:10px;padding:0 5px">✓</span>':'<span class="chip" style="height:20px;font-size:10px;padding:0 5px">—</span>')+'</td>'; }).join('');
    return '<tr><td><div class="cell-main">'+m+'</div></td>'+cells+'</tr>';
  }).join('');
  return RD_pageHead('Permission Matrix 16×22','Single source of truth — full blueprint matrix (ch25): 16 roles × 22 modules. The UI must not offer an action a role is not granted (ABAC).')+
    '<div class="banner info" style="margin-bottom:16px">'+ic('info')+'<div><b>Legend:</b> ✓ granted · — not granted. Cross-campus access stays denied (PRS C22). Ch30 open items that affect a cell are flagged on the Open Decisions tab.</div></div>'+
    '<div class="table-wrap"><table class="data" style="min-width:1200px"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>'+
    '<div class="banner" style="margin-top:16px">'+ic('zap')+'<div><b>Enforcement:</b> permission is checked server-side (ABAC policy), never by hiding a menu. Menu-hide is cosmetic; the guard is the policy.</div></div>';
}
/* ---------- Support Tickets (ch21) ---------- */
function RD_screenTickets(){
  var tk=RD_tickets;
  var rows=tk.map(function(t){ var cls=t.st==='Assigned'?'ok':(t.st==='In Progress'?'warn':'bad'); return '<div class="gate-row rd-drill" data-act="rd-drill" data-type="ticket" data-id="'+t.id+'"><span class="rd-badge '+cls+'">'+t.st+'</span><div style="flex:1"><b>'+t.id+'</b> · '+t.cat+'<div class="cell-sub">'+t.sub+'</div><div class="cell-sub">Raised by '+t.by+' · '+t.on+'</div></div><div style="text-align:right"><div class="cell-sub">Owner</div><b>'+t.owner+'</b><div class="cell-sub" style="margin-top:4px">SLA '+t.sla+'</div></div></div>'; }).join('');
  return RD_pageHead('Support Tickets (ch21)','Cross-role support workflow — raise, triage, assign, respond, resolve. Zero artifact until now; this is the proposed pattern.')+
    '<div class="banner info" style="margin-bottom:16px">'+ic('info')+'<div><b>Flow:</b> Raised → Triage → Assigned → In Progress → Resolved → Closed. SLA per priority; auto-escalate on breach.</div></div>'+
    '<div class="rd-gate">'+rows+'</div>'+
    '<div class="grid-12" style="margin-top:16px"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Raise a ticket</div></div>'+
      '<div class="field"><label>Category</label><select><option>Proof correction</option><option>Reprint request</option><option>Data issue</option><option>Feature ask</option><option>Delivery issue</option></select></div>'+
      '<div class="field"><label>Priority</label><select><option>High</option><option>Medium</option><option>Low</option></select></div>'+
      '<div class="field"><label>Describe the issue</label><textarea rows="3" placeholder="What happened, on which design/batch/proof..."></textarea></div>'+
      '<div class="field"><button class="btn primary" data-act="rd-ticket-raise">'+ic('zap')+' Raise ticket</button></div>'+
    '</div></div><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Escalation policy</div></div>'+
      '<div class="card-sub" style="margin-bottom:10px">If the SLA breaches, the ticket escalates to the next owner automatically.</div>'+
      '<div class="gate-row"><span class="rd-badge bad">High</span><div style="flex:1">2h SLA · auto-escalate to Super Admin on breach</div></div>'+
      '<div class="gate-row"><span class="rd-badge warn">Med</span><div style="flex:1">6h SLA · auto-escalate to Main Vendor</div></div>'+
      '<div class="gate-row"><span class="rd-badge ok">Low</span><div style="flex:1">24h SLA · no escalation</div></div>'+
    '</div></div></div>';
}
/* ---------- Live variable-data sample preview ---------- */
var RD_SAMPLE = { full_name:'Diya Patel', father_name:'Ramesh Patel', admission_no:'ADM-2026-0187', class:'7', section:'A', blood_group:'B+', dob:'12 Mar 2013', qr_token:'EDUM-7A-0187' };
function RD_cardRender(design, rev, data){
  var f = {};
  rev.fieldDefs.forEach(function(fd){ f[fd.key] = data[fd.key] || ((fd.type==='system')?'QR':''); });
  var band = '<div class="rd-mock-band" style="background:'+design.tint+'">'+design.name.toUpperCase().slice(0,16)+'</div>';
  var body = '<div class="rd-mock-body" style="padding:6px 8px"><div class="rd-mock-photo" style="width:34px;height:42px;background:linear-gradient(135deg,#c9d2ec,#aeb9de)"></div>'+
    '<div style="flex:1;display:flex;flex-direction:column;gap:3px;font-size:6.5px;line-height:1.35">'+
    '<b style="font-size:7.5px">'+ (f.full_name||'—') +'</b>'+
    '<div>ADM: '+ (f.admission_no||'—') +'</div>'+
    '<div>Class '+ (f.class||'—') + (f.section?(' '+f.section):'') + (f.blood_group?(' · '+f.blood_group):'') +'</div>'+
    (f.father_name?'<div>Guardian: '+f.father_name+'</div>':'')+
    '</div><div style="display:flex;flex-direction:column;align-items:center;gap:2px"><div class="rd-mock-qr" style="position:static;width:20px;height:20px"></div><div style="font-size:5px">'+(f.qr_token||'')+'</div></div></div>';
  return '<div class="rd-card-mock" style="width:200px;height:126px;font-size:6.5px">'+band+body+'</div>';
}
function RD_openPreview(id){
  var d = RD_byId(id); if (!d) return;
  var rev = RD_curRev(d);
  var front = RD_cardRender(d, rev, RD_SAMPLE);
  var back = (d.frontBack && d.frontBack.indexOf('Back')>=0)
    ? '<div style="margin-top:12px"><div class="card-sub" style="margin-bottom:6px">Back</div>'+RD_cardRender(d, rev, {full_name:'', admission_no:'', class:'', section:'', blood_group:'', father_name:'', qr_token:'EDUM-7A-0187'})+'</div>' : '';
  RD_el('rdPreviewBody').innerHTML =
    '<div class="banner info" style="margin-bottom:14px">'+ic('zap')+'<div><b>Live variable-data render</b> — sample student bound to the design’s '+rev.fieldDefs.length+' field defs. In production each student’s data is merged on the fly (VDP engine).</div></div>'+
    '<div class="card-sub" style="margin-bottom:6px">Front · '+d.name+' rev '+rev.v+'</div>'+front+back+
    '<div class="card-sub" style="margin-top:12px">Sample: '+RD_SAMPLE.full_name+' · ADM '+RD_SAMPLE.admission_no+' · Class '+RD_SAMPLE.class+'-'+RD_SAMPLE.section+' · '+(RD_SAMPLE.blood_group||'')+' · QR '+RD_SAMPLE.qr_token+'</div>';
  RD_el('rdPreviewTitle').textContent = d.name+' — variable-data preview';
  W_openModal('rdModalPreview');
}

/* ============================================================================
   UPGRADE (knowledge from Design Studio VDP Spec v1.0 + Template Gallery + Zero-Mapping):
   Global Field Registry, zero-mapping CSV, gallery filters/recommended/favourites,
   rule-builder correction (no priority / no default / exactly-one), change control,
   print engine, validation catalogue.
   ========================================================================== */

/* ---------- Global Field Registry — single source of field identity (DV1) ---------- */
function RD_rg(id, en, hi, type, cat, aliases, opts){
  opts = opts || {};
  return { id:id, en:en, hi:hi, type:type, cat:cat, aliases:aliases,
    sens: opts.sens||'standard', source: opts.source||'global', status: opts.status||'active',
    req: opts.req||false, max: opts.max||null,
    perms: opts.perms||{principal:'read_write',teacher:'read_write_assigned_scope',vendor:'read_only_project_scope',student:'read_own'},
    avail: opts.avail||['form_settings','designer','csv_import','rule_builder','pdf_generation'] };
}
var RD_REGISTRY = [
  RD_rg('student_name','Student Name','विद्यार्थी का नाम','text','student_identity',['name','studentName','full_name','full name','candidate_name']),
  RD_rg('first_name','First Name','पहला नाम','text','student_identity',['first','firstName']),
  RD_rg('middle_name','Middle Name','मध्य नाम','text','student_identity',['middle','middleName']),
  RD_rg('last_name','Last Name','अंतिम नाम','text','student_identity',['last','lastName']),
  RD_rg('father_name',"Father's Name",'पिता का नाम','text','student_identity',['father','fatherName','fathers_name']),
  RD_rg('mother_name',"Mother's Name",'माता का नाम','text','student_identity',['mother','motherName']),
  RD_rg('guardian_name','Guardian Name','अभिभावक का नाम','text','student_identity',['guardian','guardianName']),
  RD_rg('date_of_birth','Date of Birth','जन्म तिथि','date','student_identity',['dob','birth_date','DOB']),
  RD_rg('gender','Gender','लिंग','enum','student_identity',['sex']),
  RD_rg('student_photo','Student Photo','छात्र फोटो','image','student_identity',['photo','student_photo_url','image','img'],{req:true}),
  RD_rg('student_signature','Student Signature','छात्र हस्ताक्षर','image','student_identity',['signature','sig']),
  RD_rg('blood_group','Blood Group','रक्त समूह','enum','student_identity',['bloodgroup','blood_group'],{sens:'sensitive',avail:['form_settings','designer','csv_import','rule_builder']}),
  RD_rg('admission_number','Admission Number','प्रवेश संख्या','text','academic',['admission_no','adm_no','admissionnumber','admission_number']),
  RD_rg('roll_number','Roll Number','रोल नंबर','text','academic',['roll','roll_no','rollNo']),
  RD_rg('registration_number','Registration Number','पंजीकरण संख्या','text','academic',['reg_no','registration_no']),
  RD_rg('class_name','Class','कक्षा','enum','academic',['class','cls']),
  RD_rg('section_name','Section','सेक्शन','enum','academic',['section','sec']),
  RD_rg('class_section','Class & Section','कक्षा और सेक्शन','text','academic',['class_section','cs'],{source:'derived'}),
  RD_rg('academic_session','Academic Session','शैक्षणिक सत्र','text','academic',['session','academic_year']),
  RD_rg('house_name','House','सदन','enum','academic',['house']),
  RD_rg('stream_name','Stream','धारा','text','academic',['stream']),
  RD_rg('medium','Medium','माध्यम','text','academic',[]),
  RD_rg('student_status','Student Status','छात्र स्थिति','enum','academic',['status']),
  RD_rg('father_mobile','Father Mobile','पिता मोबाइल','phone','contact',['father_phone','father_mobile_no']),
  RD_rg('mother_mobile','Mother Mobile','माता मोबाइल','phone','contact',['mother_phone']),
  RD_rg('guardian_mobile','Guardian Mobile','अभिभावक मोबाइल','phone','contact',['guardian_phone']),
  RD_rg('parent_mobile','Parent Mobile','अभिभावक मोबाइल','phone','contact',['parent_phone']),
  RD_rg('student_mobile','Student Mobile','छात्र मोबाइल','phone','contact',['student_phone']),
  RD_rg('email_address','Email Address','ईमेल पता','email','contact',['email']),
  RD_rg('permanent_address','Permanent Address','स्थायी पता','text','contact',['address']),
  RD_rg('current_address','Current Address','वर्तमान पता','text','contact',['curr_address']),
  RD_rg('city','City','शहर','text','contact',[]),
  RD_rg('district','District','जिला','text','contact',[]),
  RD_rg('state','State','राज्य','text','contact',[]),
  RD_rg('pincode','PIN Code','पिन कोड','text','contact',['pin','zip']),
  RD_rg('transport_type','Transport Type','परिवहन प्रकार','enum','transport',['transport'],{avail:['form_settings','designer','csv_import','rule_builder']}),
  RD_rg('transport_mode','Transport Mode','परिवहन मोड','enum','transport',['mode']),
  RD_rg('vehicle_number','Vehicle Number','वाहन संख्या','text','transport',['vehicle_no']),
  RD_rg('route_number','Route Number','मार्ग संख्या','text','transport',['route_no']),
  RD_rg('route_name','Route Name','मार्ग नाम','text','transport',['route']),
  RD_rg('pickup_point','Pickup Point','पिकअप बिंदु','text','transport',['pickup']),
  RD_rg('drop_point','Drop Point','ड्रॉप बिंदु','text','transport',['drop']),
  RD_rg('driver_name','Driver Name','चालक नाम','text','transport',['driver']),
  RD_rg('driver_mobile','Driver Mobile','चालक मोबाइल','phone','transport',['driver_phone']),
  RD_rg('school_name','School Name','विद्यालय का नाम','text','school',['school']),
  RD_rg('school_code','School Code','विद्यालय कोड','text','school',['code']),
  RD_rg('school_logo','School Logo','विद्यालय लोगो','image','school',['logo']),
  RD_rg('school_address','School Address','विद्यालय पता','text','school',[]),
  RD_rg('school_phone','School Phone','विद्यालय फोन','phone','school',[]),
  RD_rg('school_email','School Email','विद्यालय ईमेल','email','school',[]),
  RD_rg('school_website','School Website','विद्यालय वेबसाइट','url','school',['website']),
  RD_rg('principal_name','Principal Name','प्रधानाचार्य नाम','text','school',['principal']),
  RD_rg('card_issue_date','Issue Date','जारी दिनांक','date','production',['issue_date'],{source:'system'}),
  RD_rg('card_valid_upto','Valid Upto','मान्य तिथि','date','production',['valid_upto','valid_till','expiry'],{source:'system'}),
  RD_rg('card_serial_number','Card Serial Number','कार्ड क्रमांक','text','production',['serial'],{source:'system'}),
  RD_rg('card_barcode','Barcode','बारकोड','barcode','production',['barcode'],{source:'system'}),
  RD_rg('card_qr_code','QR Code','क्यूआर कोड','qr','production',['qr','qrcode','qr_code'],{source:'system'}),
  RD_rg('print_batch_number','Print Batch','प्रिंट बैच','system','production',['batch_no'],{source:'system'}),
  RD_rg('employee_name','Employee Name','कर्मचारी नाम','text','staff',['staff_name']),
  RD_rg('employee_id','Employee ID','कर्मचारी आईडी','text','staff',['staff_id']),
  RD_rg('employee_designation','Designation','पदनाम','text','staff',['designation']),
  RD_rg('employee_department','Department','विभाग','text','staff',['department']),
  RD_rg('employee_photo','Employee Photo','कर्मचारी फोटो','image','staff',['staff_photo']),
  RD_rg('employee_mobile','Employee Mobile','कर्मचारी मोबाइल','phone','staff',['staff_mobile']),
  RD_rg('employee_email','Employee Email','कर्मचारी ईमेल','email','staff',['staff_email']),
  RD_rg('teacher_subject','Subject','विषय','text','staff',['subject']),
  RD_rg('teacher_class','Assigned Class','निर्धारित कक्षा','text','staff',['assigned_class']),
  RD_rg('vendor_name','Vendor Name','विक्रेता नाम','text','vendor',['vendor'],{avail:['designer','pdf_generation']}),
  RD_rg('vendor_code','Vendor Code','विक्रेता कोड','text','vendor',['vcode'],{avail:['designer','pdf_generation']}),
  RD_rg('vendor_gst_number','GST Number','जीएसटी संख्या','text','vendor',['gst'],{avail:['designer','pdf_generation']}),
  RD_rg('project_name','Project Name','परियोजना नाम','system','system',['project'],{source:'system'}),
  RD_rg('project_code','Project Code','परियोजना कोड','system','system',[],{source:'system'}),
  RD_rg('proof_approved_at','Proof Approved At','प्रमाण स्वीकृति','datetime','system',[],{source:'system'}),
  RD_rg('print_status','Print Status','प्रिंट स्थिति','system','system',[],{source:'system'}),
  RD_rg('dispatch_date','Dispatch Date','प्रेषण दिनांक','date','system',[],{source:'system'})
];
function RD_regById(id){ return RD_REGISTRY.filter(function(r){ return r.id===id; })[0]; }
function RD_regFieldKey(key){ return RD_REGISTRY.filter(function(r){ return r.id===key; })[0]; }
/* Resolve a CSV header / label / alias to a canonical field id (zero-mapping). */
function RD_canon(header){
  var h = String(header||'').trim().toLowerCase().replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,'');
  if (!h) return { id:null, matched:false, conflict:false };
  if (RD_regById(h)) return { id:h, matched:true, conflict:false };
  var hits = RD_REGISTRY.filter(function(r){
    return (r.en.toLowerCase().replace(/\s+/g,'_')===h)
      || r.aliases.some(function(a){ return String(a).toLowerCase().replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,'')===h; });
  });
  if (hits.length===1) return { id:hits[0].id, matched:true, conflict:false };
  if (hits.length>1) return { id:hits[0].id, matched:true, conflict:true };
  return { id:null, matched:false, conflict:false };
}

/* ---------- Zero-mapping CSV demo (aliases → canonical, conflict detection) ---------- */
var RD_CSV_SAMPLE = {
  headers:['Student Name','fatherName','Class','Section','Photo','Roll No','Transport','House'],
  rows:[ ['Rahul Sharma','Suresh Sharma','LKG-A','A','rahul.jpg','101','school_bus','blue'], ['Priya Verma','Rajesh Verma','LKG-A','A','priya.jpg','102','day_scholar','red'], ['Aman Singh','Ramesh Singh','5','B','','201','school_van','green'], ['Neha Kaur','Harpreet Kaur','5','B','neha.jpg','202','parent_drop','yellow'] ]
};
function RD_csvAnalysis(){
  return RD_CSV_SAMPLE.headers.map(function(h){
    var c = RD_canon(h);
    return { header:h, canonical:c.id, state: c.conflict?'conflict':(c.matched?'recognized':'unmatched') };
  });
}

/* ---------- Upgrade state ---------- */
RD_state.gallery = { q:'', cat:'', orient:'', size:'', fav:false };
RD_state.favs = {};
RD_state.recent = [];
RD_state.sampleMode = true;
RD_state.printMode = 'A';
RD_state.changeReqs = [
  { id:'CR-501', instanceId:'PDI-03', type:'Photo correction', reason:'Photo of 2 students updated by parent request', records:'2 records', by:'Principal · ABC Public School', at:'25 Nov 2026', status:'Raised', evidence:'change_request.pdf' },
  { id:'CR-502', instanceId:'PDI-03', type:'Design change (post-lock)', reason:'Add blood group to card per health desk', records:'410 records', by:'Principal · ABC Public School', at:'27 Nov 2026', status:'Raised', evidence:'health_desk_memo.docx' }
];

/* ---------- Card metadata helper (used/available + grade) ---------- */
function RD_cardMeta(d, rev, form){
  var c = RD_compat(d, rev, form);
  return { used: rev.fieldDefs.length, avail: c.matched.length, reqMissing: c.missingReq.length, grade: c.grade };
}

/* ---------- Template Gallery (upgraded) ---------- */
function RD_thumbMini(d, w){
  return '<div style="width:'+(w||150)+'px;height:'+Math.round((w||150)*0.63)+'px;border-radius:6px;background:'+RD_es(d.tint)+'18;display:grid;place-items:center;overflow:hidden"><div class="rd-card-mock" style="width:110px;height:69px;font-size:5px">'+RD_mockCard(d).replace(/class="rd-card-mock"/,'').trim()+'</div></div>';
}
function RD_starBtn(id){
  var on = RD_state.favs[id] ? ' on' : '';
  return '<button class="rd-star'+(on)+'" data-act="rd-fav" data-id="'+id+'" aria-label="Favourite">'+(on?'★':'☆')+'</button>';
}
function RD_galleryCard(d){
  var proj = RD_projById(RD_state.projectId)||RD_projects[0];
  var rev = RD_curRev(d);
  var meta = RD_cardMeta(d, rev, proj.form);
  var gradeTone = meta.grade==='fully'?'ok':(meta.grade==='partial'?'warn':'bad');
  var gradeLbl = meta.grade==='fully'?'Compatible':(meta.grade==='partial'?'Review':'Blocked');
  var canUse = meta.grade!=='incompatible';
  return '<div class="rd-card"><div class="rd-thumb" style="background:'+RD_es(d.tint)+'14;cursor:pointer" data-act="rd-design" data-id="'+d.id+'" title="View revision history">'+RD_mockCard(d)+RD_starBtn(d.id)+'</div>'+
    '<div class="rd-body"><div class="rd-name">'+RD_es(d.name)+'</div>'+
    '<div class="rd-meta">'+RD_chip(d.category,'primary')+RD_chip(RD_es(d.w)+'×'+RD_es(d.h)+' mm')+RD_chip(d.orient)+'</div>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:2px"><span class="rd-badge '+gradeTone+'">'+gradeLbl+'</span><span class="cell-sub">variables '+meta.avail+' / '+meta.used+'</span></div>'+
    (meta.reqMissing?'<div class="cell-sub" style="color:var(--danger)">- '+RD_es(rev.fieldDefs.filter(function(fd){return fd.required;}).map(function(fd){return fd.label;}).join(', '))+' required</div>':'')+
    '</div><div class="rd-actions"><button class="btn btn-primary" data-act="rd-use" data-id="'+d.id+'" '+(canUse?'':'disabled')+'>'+ic('layers')+'Use</button>'+
    '<button class="btn btn-outline" data-act="rd-preview" data-id="'+d.id+'">'+ic('eye')+'Preview</button>'+
    (d.owner==='vendor'?'<button class="btn btn-outline" data-act="rd-newrev" data-id="'+d.id+'">'+ic('edit')+'Edit</button>':'')+'</div></div>';
}
function RD_recRow(){
  var proj = RD_projById(RD_state.projectId)||RD_projects[0];
  var rec = RD_designs.filter(function(d){ var c=RD_compat(d,RD_curRev(d),proj.form); return c.grade!=='incompatible'; }).slice(0,4);
  return '<div class="rd-rec">'+rec.map(function(d){
    return '<div class="rec-item" data-act="rd-use" data-id="'+d.id+'"><div class="rec-thumb">'+RD_thumbMini(d,90)+'</div><div class="rec-name">'+RD_es(d.name)+'</div></div>';
  }).join('')+'</div>';
}
function RD_recentRow(){
  if (!RD_state.recent.length) return '';
  return '<div class="rd-rec">'+RD_state.recent.map(function(id){
    var d = RD_byId(id); if(!d) return '';
    return '<div class="rec-item" data-act="rd-use" data-id="'+d.id+'"><div class="rec-thumb">'+RD_thumbMini(d,90)+'</div><div class="rec-name">'+RD_es(d.name)+'</div></div>';
  }).join('')+'</div>';
}
function RD_screenGallery(){
  var proj = RD_projById(RD_state.projectId)||RD_projects[0];
  var g = RD_state.gallery;
  var list = RD_designs.filter(function(d){
    var rev = RD_curRev(d);
    if (g.fav && !RD_state.favs[d.id]) return false;
    if (g.cat && d.category!==g.cat) return false;
    if (g.orient && d.orient!==g.orient) return false;
    if (g.size && d.w+'×'+d.h!==g.size) return false;
    if (g.q && d.name.toLowerCase().indexOf(g.q.toLowerCase())<0 && d.code.toLowerCase().indexOf(g.q.toLowerCase())<0) return false;
    return true;
  });
  return RD_pageHead('Template Gallery','Select a reusable design for this project. Cards show real-time compatibility with the selected school\\u2019s Form Settings (zero-mapping: variables come from the Global Field Registry).',
      '<button class="btn btn-primary" data-act="rd-create">'+ic('plus')+'New design</button>')+
    '<div class="rd-gfilter"><input class="gsearch" data-rd="g-q" placeholder="Search templates..." value="'+RD_es(g.q)+'">'+
    '<select data-rd="g-cat"><option value="">All categories</option>'+['Student ID Card','Staff ID Card','Teacher ID Card'].map(function(c){return '<option'+(g.cat===c?' selected':'')+'>'+c+'</option>';}).join('')+'</select>'+
    '<select data-rd="g-orient"><option value="">All orientations</option><option'+(g.orient==='Landscape'?' selected':'')+'>Landscape</option><option'+(g.orient==='Portrait'?' selected':'')+'>Portrait</option></select>'+
    '<select data-rd="g-size"><option value="">All sizes</option><option'+(g.size==='85.6×54'?' selected':'')+'>85.6×54</option></select>'+
    '<label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;cursor:pointer"><input type="checkbox" data-rd="g-fav"'+(g.fav?' checked':'')+'> Favourites</label>'+
    '<label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;cursor:pointer"><input type="checkbox" data-rd="g-sample"'+(RD_state.sampleMode?' checked':'')+'> Use with Sample Data</label></div>'+
    '<div class="banner info" style="margin-bottom:18px">'+ic('info')+'<div><b>Global Field Registry drives this gallery.</b> Every card reads its variables from the registry (field_ref) and grades compatibility against '+RD_es(proj.name)+'\\u2019s Form Settings. No manual mapping needed — aliases auto-resolve.</div></div>'+
    '<div class="card" style="margin-bottom:18px"><div class="card-head"><div class="card-title">Recommended</div><span class="card-action chip info">based on '+RD_es(proj.product)+'</span></div>'+RD_recRow()+'</div>'+
    (RD_state.recent.length?'<div class="card" style="margin-bottom:18px"><div class="card-head"><div class="card-title">Recently used</div></div>'+RD_recentRow()+'</div>':'')+
    '<div class="rd-grid">'+(list.length?list.map(function(d){ return RD_galleryCard(d); }).join(''):'<div class="empty" style="grid-column:1/-1">'+ic('layers')+'<div class="empty-title">No templates match</div>Adjust the filters.</div>')+'</div>';
}

/* ---------- Field Registry screen ---------- */
function RD_screenRegistry(){
  var cats = ['student_identity','academic','contact','transport','school','production','staff','vendor','system'];
  var q = RD_state.gallery.q||'';
  var list = RD_REGISTRY.filter(function(r){
    if (!q) return true;
    return r.id.indexOf(q.toLowerCase())>=0 || r.en.toLowerCase().indexOf(q.toLowerCase())>=0 || r.aliases.some(function(a){return a.toLowerCase().indexOf(q.toLowerCase())>=0;});
  });
  var counts = {};
  RD_REGISTRY.forEach(function(r){ counts[r.cat]=(counts[r.cat]||0)+1; });
  var cells = list.map(function(r){
    var tone = r.sens==='sensitive'?'warn':(r.source==='system'?'info':(r.source==='derived'?'':'success'));
    return '<div class="rd-regcell rd-drill" data-act="rd-drill" data-type="field" data-id="'+RD_es(r.id)+'"><div style="display:flex;align-items:center;gap:6px;justify-content:space-between"><span class="rid">'+RD_es(r.id)+'</span>'+RD_chip(r.type,tone)+'</div>'+
      '<div class="rlbl">'+RD_es(r.en)+' · '+RD_es(r.hi)+'</div>'+
      '<div class="cell-sub" style="margin-top:3px">cat: '+RD_es(r.cat)+(r.sens==='sensitive'?' · 🔒 sensitive':'')+(r.source!=='global'?' · '+RD_es(r.source):'')+'</div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">'+r.aliases.slice(0,4).map(function(a){ return '<span class="rd-tag">'+RD_es(a)+'</span>'; }).join('')+'</div>'+
      '<div class="cell-sub" style="margin-top:4px">available in: '+r.avail.join(', ')+'</div></div>';
  }).join('');
  return RD_pageHead('Global Field Registry','The single source of field identity (DV1). Every variable has a permanent field_id, labels (en/hi), type, aliases, sensitivity, permissions and validation. Designer Studio, Form Settings, CSV Import and Rules all read from here — zero-mapping.', null)+
    '<div class="grid-12" style="margin-bottom:18px">'+cats.map(function(c){
      return '<div class="kpi span-3" style="padding:12px 14px"><div class="kpi-top">'+ic('database')+'<span style="text-transform:capitalize">'+RD_es(c)+'</span></div><div class="kpi-value" style="font-size:22px">'+(counts[c]||0)+'</div></div>';
    }).join('')+'</div>'+
    '<div class="rd-gfilter"><input class="gsearch" data-rd="g-q" placeholder="Search field_id, label or alias..." value="'+RD_es(q)+'"></div>'+
    '<div class="rd-reggrid">'+cells+'</div>'+
    '<div class="banner warn" style="margin-top:18px">'+ic('alert')+'<div><b>Field IDs are immutable.</b> A display label can change (English/Hindi) but the internal field_id never changes — that is what keeps mappings, rules and proofs stable (Design Studio VDP ch8, Zero-Mapping Part 4.3). Blood group is sensitive: disabled by default, only enabled by the school, never in QR by default (ch28.10).</div></div>';
}

/* ---------- Zero-mapping CSV screen ---------- */
function RD_screenCsv(){
  var rows = RD_csvAnalysis().map(function(a){
    var tone = a.state==='recognized'?'success':(a.state==='conflict'?'danger':'warn');
    var lbl = a.state==='recognized'?('→ '+a.canonical):(a.state==='conflict'?('⚠ conflict: '+a.canonical):'no safe match');
    return '<tr><td><div class="cell-main">'+RD_es(a.header)+'</div></td><td><span class="rd-tag">'+RD_es(a.canonical||'—')+'</span></td><td>'+RD_chip(lbl,tone)+'</td></tr>';
  }).join('');
  var recFlags = RD_CSV_SAMPLE.rows.map(function(row,idx){
    var missing = [];
    if (!row[4]) missing.push('photo missing (VAL-E02)');
    if (!row[6]) missing.push('transport empty (VAL-W02)');
    return '<tr><td class="num">'+(idx+1)+'</td><td>'+RD_es(row[0])+'</td><td>'+RD_es(row[2])+'-'+RD_es(row[3])+'</td><td>'+(missing.length?missing.map(function(m){return '<span class="chip danger" style="height:22px;font-size:11px">'+m+'</span>';}).join(' '):'<span class="chip success" style="height:22px;font-size:11px">OK</span>')+'</td></tr>';
  }).join('');
  return RD_pageHead('Zero-Mapping CSV Import','One CSV, one canonical model. Headers resolve to registry field_ids via aliases; unresolved or conflicting columns are flagged, never silently overwritten. Validation distinguishes registered / not-enabled / not-mapped / missing-value / wrong-type.', null)+
    '<div class="grid-12" style="margin-bottom:18px"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Header resolution</div><span class="card-action chip success">'+(RD_CSV_SAMPLE.headers.length)+' columns</span></div><div class="table-wrap"><table class="data" style="min-width:0"><thead><tr><th>Imported header</th><th>Canonical</th><th>State</th></tr></thead><tbody>'+rows+'</tbody></table></div></div></div>'+
    '<div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Record validation</div><span class="card-action chip warn">2 records flagged</span></div><div class="table-wrap"><table class="data" style="min-width:0"><thead><tr><th>#</th><th>Student</th><th>Class</th><th>Flags</th></tr></thead><tbody>'+recFlags+'</tbody></table></div></div></div></div>'+
    '<div class="banner success">'+ic('checkCircle')+'<div><b>Zero-mapping achieved.</b> Canonical snake_case naming + designer variable picker (no free-text) + header normalisation + alias registry → template variables already match, direct render, no mapping UI (Zero-Mapping Part 10). Random client CSVs still fall back to the inline correction drawer.</div></div>';
}

/* ---------- Rule Builder (corrected: no priority / no default / exactly-one) ---------- */
function RD_rulesScreen(){
  var proj = RD_projById(RD_state.projectId)||RD_projects[0];
  var insts = RD_instances.filter(function(i){ return i.projectId===proj.id; });
  var classes = ['1','2','3','4','5','6','7','8'];
  var per = Math.max(1, Math.round(proj.students/classes.length));
  // simulated per-class assignment: exactly one design per student, conflict + unassigned
  var rows = classes.map(function(c,idx){
    var assigned = insts.length ? Math.round(per*0.9) : 0;
    var un = Math.max(0, per-assigned);
    var conf = (idx===2 && insts.length>1) ? 24 : 0;
    return { cls:c, assigned:assigned, unassigned:un, conflict:conf };
  });
  var totalA=0,totalU=0,totalC=0;
  rows.forEach(function(r){ totalA+=r.assigned; totalU+=r.unassigned; totalC+=r.conflict; });
  var ruleCards = insts.map(function(i){
    var d = RD_byId(i.templateId);
    var cnt = i.rule?RD_ruleMatchCount(i.rule,proj):0;
    var conf = i.rule ? RD_ruleConflict(i.rule,i.id) : false;
    var fld = i.rule?proj.form.fields.filter(function(f){return f.key===i.rule.field;})[0]:null;
    return '<div class="rd-cr"><div class="cr-head"><div>'+RD_es(i.id)+' · '+RD_es(d.name)+'</div>'+RD_chip(i.status,i.status==='Locked'?'success':(i.status==='Proof Pending'?'warn':'info'))+'</div>'+
      '<div class="cell-sub">Condition: '+(i.rule?(RD_es(fld?fld.label:i.rule.field)+' '+RD_es(i.rule.op)+' ('+RD_es(i.rule.values.join(', '))+')'):'All students (explicit, not a default)')+'</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="chip '+(conf?'danger':'success')+'">'+RD_num(cnt)+' matched</span>'+(conf?'<span class="chip danger">⚠ '+RD_num(conf)+' conflict</span>':'<span class="chip success">no overlap</span>')+'</div></div>';
  }).join('');
  var compRows = [
    { comp:'Lanyard', on:'transport_type', val:'school_bus', out:'Blue lanyard' },
    { comp:'Lanyard', on:'transport_type', val:'day_scholar', out:'White lanyard' },
    { comp:'Lanyard', on:'house_name', val:'red', out:'Red lanyard' },
    { comp:'Lanyard', on:'house_name', val:'blue', out:'Blue lanyard' }
  ].map(function(r){
    return '<div class="rd-comprow"><span class="rd-zone" style="width:70px">'+RD_es(r.comp)+'</span><div><b>'+RD_es(r.on)+' = '+RD_es(r.val)+'</b><div class="cell-sub">→ '+RD_es(r.out)+'</div></div></div>';
  }).join('');
  return RD_pageHead('Rule Builder (Assignment)','Corrected per Design Studio VDP ch13 + Zero-Mapping Part 7: <b>no priority-based assignment, no implicit default, every student exactly one design</b>. Overlaps are errors; conflicts block locking.', null)+
    '<div class="banner danger" style="margin-bottom:18px">'+ic('alert')+'<div><b>RDL-011 / RDL-012 / RDL-013 (adopted)</b> — Do NOT reintroduce priority + first-match + default design. Each record gets exactly one applicable design; conflicts detected before lock; a design with no condition is explicitly assigned to the remaining unassigned records only.</div></div>'+
    '<div class="grid-12" style="margin-bottom:18px"><div class="kpi span-4"><div class="kpi-top">'+ic('users')+'Assigned (exactly one)</div><div class="kpi-value num">'+RD_num(totalA)+'</div></div>'+
    '<div class="kpi span-4"><div class="kpi-top">'+ic('alert')+'Unassigned</div><div class="kpi-value num">'+RD_num(totalU)+'</div></div>'+
    '<div class="kpi span-4"><div class="kpi-top">'+ic('slash')+'Conflicts</div><div class="kpi-value num">'+RD_num(totalC)+'</div></div></div>'+
    '<div class="grid-12" style="margin-bottom:18px"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Design rules · '+RD_es(proj.name)+'</div><span class="card-action chip info">'+insts.length+' designs</span></div><div class="rd-stack" style="gap:10px">'+ruleCards+'</div></div></div>'+
    '<div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Per-class coverage</div><span class="card-action chip '+(totalC?'danger':'success')+'">'+(totalC?'resolve conflicts':'100% coverage target')+'</span></div>'+rows.map(function(r){
      var pct = Math.min(100, Math.round(r.assigned/per*100));
      return '<div class="rd-layout-row"><span class="rd-zone">Class '+r.cls+'</span><div style="flex:1"><div class="progress '+(r.conflict?'':'success')+'"><span style="width:'+pct+'%"></span></div><div class="m-dst" style="margin-top:2px">'+RD_num(r.assigned)+' assigned'+(r.unassigned?' · <span style="color:var(--warn)">'+RD_num(r.unassigned)+' unassigned</span>':'')+(r.conflict?' · <span style="color:var(--danger)">'+RD_num(r.conflict)+' conflict</span>':'')+'</div></div></div>';
    }).join('')+'<div style="margin-top:12px"><button class="btn btn-outline" data-act="rd-assign-remaining">'+ic('checkCircle')+'Assign remaining explicitly</button> <button class="btn btn-outline" data-act="rd-addrule" data-id="'+insts[0].id+'">'+ic('plus')+'Add rule</button></div></div></div></div>'+
    '<div class="grid-12"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Component assignment (separate from card design)</div><span class="card-action chip info">lanyard / accessory</span></div>'+
    '<div class="banner info" style="margin-bottom:10px">'+ic('info')+'<div>Transport and house determine the <b>lanyard</b>, not a competing full-card design. This avoids dozens of unnecessary templates for class × gender × transport × house combinations (Zero-Mapping Part 7.3).</div></div>'+compRows+'</div></div>'+
    '<div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Conflict / unassigned actions</div></div>'+
    '<div class="rd-cr"><div class="cr-head"><b>⚠ 24 students match more than one design</b></div><div class="cell-sub">VAL-E06 · classes 1-3 overlap Colorful School and Modern Blue. Adjust rules or exclude, then re-check. Continue is disabled until 0.</div><div style="display:flex;gap:8px"><button class="btn btn-sm btn-outline" data-act="rd-fix-conflict">Edit rule</button><button class="btn btn-sm btn-outline" data-act="rd-exclude">Exclude students (reason)</button></div></div>'+
    '<div class="rd-cr" style="margin-top:10px"><div class="cr-head"><b>'+RD_num(totalU)+' students have no design yet</b></div><div class="cell-sub">VAL-E03 · no implicit default. Assign a design explicitly to the remaining unassigned records, or exclude them.</div><div style="display:flex;gap:8px"><button class="btn btn-sm btn-primary" data-act="rd-assign-remaining">Assign to unassigned</button></div></div></div></div>';
}

/* ---------- Validation catalogue + live checks ---------- */
function RD_screenValidation(){
  var vals = RD_VALC.map(function(v){
    return '<tr class="rd-drill" data-act="rd-drill" data-type="validation" data-id="'+v.id+'"><td><span class="rd-tag">'+v.id+'</span></td><td>'+RD_chip(v.sev==='E'?'Error':'Warning',v.sev==='E'?'danger':'warn')+'</td><td>'+RD_es(v.msg)+'</td><td class="cell-sub">'+RD_es(v.act)+'</td></tr>';
  }).join('');
  var live = [
    { c:'Unassigned (VAL-E03)', n:48, tone:'warn' },
    { c:'Overlap (VAL-E06)', n:24, tone:'danger' },
    { c:'Photo below minimum (VAL-E04)', n:7, tone:'danger' },
    { c:'Optional field empty (VAL-W02)', n:11, tone:'warn' },
    { c:'Long name / Indic fit (VAL-W01)', n:19, tone:'warn' },
    { c:'Stale records (MSG-30)', n:2, tone:'warn' }
  ].map(function(r){ return '<div class="rd-layout-row"><span class="rd-zone" style="width:230px">'+RD_es(r.c)+'</span><div style="flex:1"><div class="progress '+(r.tone)+'"><span style="width:'+Math.min(100,Math.round(r.n/48*100))+'%"></span></div><div class="m-dst">'+r.n+' records</div></div></div>'; }).join('');
  return RD_pageHead('Validation','One common engine for Designer, Form Settings, CSV importer and PDF generator (Design Studio VDP ch15, Zero-Mapping Part 8). Catalogue + live run on the selected project.', null)+
    '<div class="grid-12" style="margin-bottom:18px"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Live validation · '+RD_es((RD_projById(RD_state.projectId)||RD_projects[0]).name)+'</div><span class="card-action chip danger">7 errors · 32 warnings</span></div>'+live+'</div></div>'+
    '<div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Stress case · longest name (Indic)</div><span class="card-action chip warn">auto-fit</span></div>'+
    '<div class="rd-card-mock" style="width:220px;height:138px;font-size:6.5px"><div class="rd-mock-band" style="background:#4F5BD5">MODERN BLUE</div><div class="rd-mock-body"><div class="rd-mock-photo" style="width:34px;height:42px"></div><div style="flex:1"><b style="font-size:8px">प्रियदर्शिनी शर्मा</b><div>ADM: 2026-0187</div><div>Class 7-A</div><div style="color:var(--warn);font-size:5.5px">auto-fit: 3 steps, no overflow</div></div></div></div>'+
    '<div class="cell-sub" style="margin-top:8px">Smart fit reduces size in steps until the longest name fits the box; warnings listed; no overflow outside the box (Q13).</div></div></div></div>'+
    '<div class="card"><div class="card-head"><div class="card-title">Validation catalogue</div><span class="card-action chip info">'+RD_VALC.length+' rules (VDP spec ch15)</span></div><div class="table-wrap"><table class="data" style="min-width:0"><thead><tr><th>ID</th><th>Severity</th><th>Condition</th><th>Action</th></tr></thead><tbody>'+vals+'</tbody></table></div></div>';
}

/* ---------- Print engine (gate, modes, imposition, batches, QC, reprint) ---------- */
function RD_gangSheets(sel, opts, maxSheets){
  opts = opts || RD_state.sheet || {};
  var imp = RD_impose(), up = imp.up, cols = imp.cols;
  var duplex = !!opts.duplex, secHeader = !!opts.secHeader, cover = !!opts.cover, group = !!opts.group;
  if(cover) group = true; /* cover page only makes sense per client block */
  var ar = (imp.pw/imp.ph).toFixed(3);
  var blocks = sel.map(function(sc){
    var cards = []; for(var i=0;i<sc.cards;i++){ cards.push({s:sc, cn:i+1}); }
    return { s:sc, cards:cards };
  });
  var sheets = [], cardCount = 0;
  sel.forEach(function(sc){ cardCount += sc.cards; });
  /* duplex: front-back product (duplexDesign) ya manual Duplex toggle ON → front sheets + back sheets ALAG */
  /* correction: TYPE selection is user-chosen (Step 1.3). gang locks to selected type. */
  var duplexOn = (opts.type != null) ? (opts.type === 'duplex') : !!(duplex || RD_prodById(opts.product||'idcard').duplexDesign);
  function side(c, sd){ return {s:c.s, cn:c.cn, side:sd}; }
  function pack(cards, sd){
    for(var i=0;i<cards.length;i+=up){ sheets.push({type:'cards', side:sd||'front', items:cards.slice(i, i+up)}); }
  }
  if(group){
    blocks.forEach(function(b){
      if(cover) sheets.push({type:'cover', s:b.s});
      if(secHeader) sheets.push({type:'header', s:b.s});
      if(duplexOn){ pack(b.cards.map(function(c){return side(c,'front');}),'front'); pack(b.cards.map(function(c){return side(c,'back');}),'back'); }
      else pack(b.cards);
    });
  } else {
    var pool = [];
    blocks.forEach(function(b){
      if(secHeader) pool.push({header:true, s:b.s});
      b.cards.forEach(function(c){ pool.push(c); });
    });
    if(duplexOn){ pack(pool.map(function(c){return side(c,'front');}),'front'); pack(pool.map(function(c){return side(c,'back');}),'back'); }
    else pack(pool);
  }
  /* --- page-setup render helpers (Windows-app + web-preview settings) --- */
  var ps = opts, hCfg = ps.header, fCfg = ps.footer; /* hCfg/fCfg booleans */
  var cutMarks = ps.cutMarks || 'none', markLen = (ps.markLen != null ? ps.markLen : 0.2);
  var alignDots = !!ps.alignDots, showPN = !!ps.pageNumbers, rot90 = !!ps.rotate90;
  var isSample = (ps.isSample === 'Yes' || ps.isSample === true);
  var total = sheets.length, show = maxSheets ? Math.min(maxSheets, total) : total, html = '';
  /* live preview: pageOnly = sirf us card-sheet number ko render karo (page X of N) */
  var pageOnly = (opts._pageOnly != null) ? opts._pageOnly : null;
  /* pehle card-sheet numbers map karo (cover/header rows ko chhod kar) */
  var cardSheetIndex = {}; var csno = 0;
  for(var q=0;q<total;q++){ if(sheets[q].type === 'cards'){ csno++; cardSheetIndex[q] = csno; } }
  var cardSheetsTotal = csno;
  /* --- header/footer: SAME text (client_name_date_time_totalsheet_totalcards, _ + - seperators), long side pe --- */
  var nowD = new Date();
  var hdrDate = nowD.toLocaleDateString();
  var hdrTime = nowD.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
  function pageClients(sh){
    var seen = {}, out = [];
    (sh.items || []).forEach(function(c){ if(c && c.s && !seen[c.s.id]){ seen[c.s.id] = 1; out.push(c.s); } });
    if(!out.length) out = sel.slice();
    return out;
  }
  function hdrLine(sh, sheetNum){
    var totSheets = total, totCards = cardCount;
    return pageClients(sh).map(function(sc){
      return [ (sc.short || sc.name || sc.school || ''), hdrDate, hdrTime, totSheets, totCards ].join('_');
    }).join(' - ');
  }
  /* header aur footer — ek jaisa text; lambi line clip nahi hoti (footer side pe continue/visible) */
  function hdrStripText(sh, sheetNum){
    var line = hdrLine(sh, sheetNum) + ' · Page ' + sheetNum + ' of ' + total;
    if(isSample) line += ' · SAMPLE';
    return line;
  }
  function headerStrip(sh, sheetNum){
    if(!hCfg) return '';
    return '<div class="rd-pstrip top detail"><span>'+RD_es(hdrStripText(sh, sheetNum))+'</span></div>';
  }
  function footerStrip(sh, sheetNum){
    if(!fCfg) return '';
    return '<div class="rd-pstrip bot detail"><span>'+RD_es(hdrStripText(sh, sheetNum))+'</span></div>';
  }
  function markDivs(){
    if(cutMarks !== 'trim3') return '';
    return '<i class="rd-pmark tl"></i><i class="rd-pmark tr"></i><i class="rd-pmark bl"></i><i class="rd-pmark br"></i>';
  }
  function dotDivs(){
    if(!alignDots) return '';
    return '<i class="rd-pmark tl" style="width:5px;height:5px;border:0;border-radius:50%;background:var(--primary)"></i>'+
           '<i class="rd-pmark tr" style="width:5px;height:5px;border:0;border-radius:50%;background:var(--primary)"></i>'+
           '<i class="rd-pmark bl" style="width:5px;height:5px;border:0;border-radius:50%;background:var(--primary)"></i>'+
           '<i class="rd-pmark br" style="width:5px;height:5px;border:0;border-radius:50%;background:var(--primary)"></i>';
  }
  for(var k=0;k<show;k++){
    var sh = sheets[k];
    if(pageOnly != null && (sh.type !== 'cards' || cardSheetIndex[k] !== pageOnly)) continue;
    if(sh.type === 'cover'){
      html += '<div class="rd-gang rd-cover"><div class="rd-cover-in"><div class="rc-school" style="color:'+sh.s.tint+'">'+RD_es(sh.s.school)+'</div><div class="rc-sub">'+RD_es(sh.s.design)+' · '+sh.s.cards+' cards · '+new Date().toLocaleDateString()+'</div><div class="rc-brand">EdumID · Design Studio VDP</div></div></div>';
      continue;
    }
    if(sh.type === 'header'){
      html += '<div class="rd-gang rd-hrow"><div class="rd-hcell" style="border-left:4px solid '+sh.s.tint+'"><b>'+RD_es(sh.s.school)+'</b><span>'+RD_es(sh.s.short)+' · '+sh.s.cards+' cards</span></div></div>';
      continue;
    }
    html += '<div class="rd-gang rd-psheet'+(imp.landscape ? ' rd-ls' : ' rd-pt')+'" style="grid-template-columns:repeat('+cols+',1fr)">' + markDivs() + dotDivs() + headerStrip(sh, cardSheetIndex[k]) +
      '<div class="rd-pgrid" style="display:grid;grid-template-columns:repeat('+cols+',1fr);gap:6px;width:100%">' + sh.items.map(function(c){
      var s = c.s;
      if(c.header) return '<div class="rd-gcell rd-hcell2" style="border-left:4px solid '+s.tint+'"><b>'+RD_es(s.short)+'</b> '+RD_es(s.school)+'</div>';
      var body = '<div class="gb" style="background:'+s.tint+'">'+RD_es(s.short)+'</div><div class="gn">'+RD_es(s.school.slice(0,20))+'</div><div class="gbn">'+s.id.slice(4)+'·'+c.cn+'</div>';
      /* rotate90: card cell ko 90deg ghuma do (aspect-ratio swap + transform) */
      var rotStyle = rot90 ? 'aspect-ratio:'+(imp.ph/imp.pw).toFixed(3)+';transform:rotate(90deg)' : 'aspect-ratio:'+ar;
      /* duplex: front sheet pe FRONT, back sheet pe BACK (alag-alag pages) */
      if(c.side === 'back') return '<div class="rd-gcell" style="'+rotStyle+'"><div class="rd-slabel" style="background:#7b1fa2">BACK</div>'+body+'</div>';
      if(c.side === 'front') return '<div class="rd-gcell" style="'+rotStyle+'"><div class="rd-slabel">FRONT</div>'+body+'</div>';
      return '<div class="rd-gcell" style="'+rotStyle+'">'+body+'</div>';
    }).join('') + '</div>' + footerStrip(sh, cardSheetIndex[k]) + '</div>';
  }
  return { html: html, total: total, cells: cardCount, up: up, group: group, cover: cover, secHeader: secHeader, duplex: duplex, cards: cardCount, cardSheets: cardSheetsTotal, pageOnly: pageOnly };
}
function RD_printGang(ids){
  var sel = RD_SCHOOLS.filter(function(x){ return ids.indexOf(x.id) >= 0; });
  if(!sel.length){ W_toast('Koi client select nahi hai — pehle schools choose karo.', 'warn'); return; }
  var o = RD_state.sheet || {}, g = RD_gangSheets(sel, o, 0), im = RD_impose();
  var lay = (g.group ? 'per-client sheets' : 'mixed gang') + ' · ' + im.sheet.name + ' · ' + g.up + '-up (' + im.product.name + ' ' + im.pw + '×' + im.ph + ' mm)';
  if(g.duplex) lay += ' · front+back';
  if(g.header) lay += ' · section headers';
  if(g.cover) lay += ' · cover pages';
  RD_el('rdBulkSheets').innerHTML = g.html;
  RD_el('rdBulkHead').textContent = 'Daily bulk print — ' + sel.length + ' clients · ' + g.cards + ' cards · ' + g.total + ' ' + im.sheet.name + ' sheets (' + lay + ') · ' + new Date().toLocaleDateString();
  window.print();
}
function RD_sheetVisual(){
  var imp = RD_impose(), up = imp.up, cols = imp.cols, hot = Math.min(7, up), ar = (imp.pw/imp.ph).toFixed(3), h = '';
  for(var i=0;i<up;i++){ h += '<div class="rd-sheet-cell'+(i<hot?' hot':'')+'" style="aspect-ratio:'+ar+'">'+(i<hot?('#'+(i+1)):'')+'</div>'; }
  return '<div class="rd-sheet" style="grid-template-columns:repeat('+cols+',1fr)">'+h+'</div>';
}
function RD_pageSetup(){
  var s = RD_state.sheet;
  var unit = s.unit || 'in', uLabel = (unit === 'in') ? 'in' : 'mm';
  function tog(k, label){ var on = !!s[k]; return '<label class="rd-toggle'+(on?' on':'')+'" data-act="rd-sheet-toggle" data-k="'+k+'"><input type="checkbox"'+(on?' checked':'')+' tabindex="-1"> '+label+'</label>'; }
  function togOn(k, label){ var on = (s[k] !== false); return '<label class="rd-toggle'+(on?' on':'')+'" data-act="rd-sheet-toggle" data-k="'+k+'"><input type="checkbox"'+(on?' checked':'')+' tabindex="-1"> '+label+'</label>'; }
  function num(key, label, step){ var v = (s[key] != null ? s[key] : ''); return '<span class="in"><span class="sub">'+label+'</span><input type="number" step="'+(step||0.01)+'" value="'+v+'" data-ps-key="'+key+'"></span>'; }
  function txt(key, label){ return '<span class="in"><span class="sub">'+label+'</span><input type="text" value="'+RD_es(s[key] != null ? s[key] : '')+'" data-ps-key="'+key+'"></span>'; }
  function sel(key, label, options){
    var cur = s[key] != null ? String(s[key]) : '';
    var opts = options.map(function(o){ var v=o[0],l=o[1]; return '<option value="'+v+'"'+(String(v)===cur?' selected':'')+'>'+l+'</option>'; }).join('');
    if(cur && options.every(function(o){ return String(o[0])!==cur; })) opts = '<option value="'+cur+'" selected>'+cur+'</option>'+opts;
    return '<span class="in"><span class="sub">'+label+'</span><select data-ps-key="'+key+'">'+opts+'</select></span>';
  }
  function chip(act,id,label,on){ return '<label class="rd-sch'+(on?' on':'')+'" data-act="'+act+'" data-id="'+id+'"><input type="checkbox"'+(on?' checked':'')+' tabindex="-1"> '+label+'</label>'; }
  /* custom paper size (Customize + W/H + Apply) */
  var customOn = !!s.custom;
  var customBox = '<div class="row" style="margin-bottom:4px">'+tog('custom','Customize paper size')+
    '<span class="in"><span class="sub">Width</span><input type="number" step="0.01" value="'+(s.customW!=null?s.customW:'')+'" data-ps-key="customW"'+(customOn?'':' disabled')+'></span>'+
    '<span class="in"><span class="sub">Height</span><input type="number" step="0.01" value="'+(s.customH!=null?s.customH:'')+'" data-ps-key="customH"'+(customOn?'':' disabled')+'></span>'+
    '<button class="btn btn-sm btn-outline" data-act="rd-ps-apply"'+(customOn?'':' disabled')+'>Apply</button>'+
    '<button class="btn btn-sm btn-tonal" data-act="rd-ps-save"'+(customOn?'':' disabled')+' title="Is custom size ko page-size dropdown mein save karo">Save</button>'+
    '<span class="sub">'+(customOn?('Custom '+uLabel+' — imposition is customW × customH'):'Customize OFF — preset sheet size')+'</span></div>';
  /* product Step 1 mein dropdown se select hua — yahan sirf readonly line */
  var prod = RD_prodById(s.product);
  function rawSel(key, options){
    var cur = s[key] != null ? String(s[key]) : '';
    var opts = options.map(function(o){ var v=o[0],l=o[1]; return '<option value="'+v+'"'+(String(v)===cur?' selected':'')+'>'+l+'</option>'; }).join('');
    if(cur && options.every(function(o){ return String(o[0])!==cur; })) opts = '<option value="'+cur+'" selected>'+cur+'</option>'+opts;
    return '<select data-ps-key="'+key+'">'+opts+'</select>';
  }
  var tmplSel = '<div class="cfg-row"><span class="cfg-label">Product</span><div class="togs"><span class="chip info">'+prod.name+'</span><span class="chip info">'+prod.qty+' ready to print</span><span class="cell-sub">step 1 mein select kiya — wapas jao to badlo</span></div></div>';
  /* correction: product select -> size VARIANT -> TYPE(single/duplex). size variants predefined per product */
  var prodSizes = (prod.id==='idcard') ? RD_CARDSIZES
    : [{ id:prod.id, label:prod.w+' × '+prod.h, w:prod.w, h:prod.h, orient:(prod.w>prod.h?'Landscape':'Portrait') }];
  var cardSel = '<div class="cfg-row"><span class="cfg-label">Size variant</span><div class="togs">'+rawSel('cardSize', prodSizes.map(function(c){ return [c.id, c.label+' mm · '+c.orient]; }))+'</div></div>';
  var typeSel = '<div class="cfg-row"><span class="cfg-label">Type</span><div class="togs">'
    + '<span class="seg"><span class="segbtn'+(s.type!=='duplex'?' on':'')+'" data-act="rd-type" data-v="single" tabindex="-1">Single side</span>'
    + '<span class="segbtn'+(s.type==='duplex'?' on':'')+'" data-act="rd-type" data-v="duplex" tabindex="-1">Duplex (front+back)</span></span>'
    + '<span class="sub">'+(s.type==='duplex'?'front sheet + back sheet alag-alag pages pe':'single side — sab designs ek hi page pe')+'</span></div></div>';
  var sheetSel = '<div class="cfg-row"><span class="cfg-label">Page size</span><div class="togs">'+rawSel('sheet', RD_SHEETS.map(function(sh){ return [sh.id, sh.name+' — '+sh.note]; }))+'</div></div>';
  /* single live imposition summary */
  var imp = RD_impose(), u2 = (s.unit==='in')?'in':'mm';
  var summary = imp.cols+' × '+imp.rows+' = <b>'+imp.up+' per sheet</b> · '+imp.pw+'×'+imp.ph+' mm card on '+imp.sheet.name+
    (imp.useCustom?(' (custom '+s.customW+'×'+s.customH+' '+u2+')'):'')+
    ' · margins L'+s.marginL+' R'+s.marginR+' T'+s.marginT+' B'+s.marginB+' · spacing H'+s.hSpacing+' V'+s.vSpacing+' '+u2+' · DPI '+s.dpi;
  return '<div class="rd-psetup">'+
    '<div class="row" style="margin-bottom:8px"><span class="chip info" data-ps-summary>'+summary+'</span></div>'+
    '<div class="row"><span class="cfg-label" style="min-width:auto;margin:0">Setup</span>'+
      sel('unit','Unit',[['in','Inches (in)'],['mm','Millimeters (mm)']])+
      sel('dpi','DPI',[[360,'360'],[720,'720'],[1440,'1440']])+
      sel('orientation','Orientation',[['landscape','Landscape'],['portrait','Portrait']])+
      sel('isSample','Is sample',[['No','No'],['Yes','Yes']])+
      '<span class="sub">Preview LIVE update hota hai — koi Apply nahi chahiye.</span></div>'+
    tmplSel + sheetSel +
    '<div class="cfg-label">Custom paper size</div>'+customBox+
    '<div class="cfg-label">Margins &amp; spacing ('+uLabel+')</div>'+
    '<div class="row">'+num('marginL','Left')+num('marginR','Right')+num('marginT','Top')+num('marginB','Bottom')+num('hSpacing','H Spacing')+num('vSpacing','V Spacing')+
    '<button class="btn btn-sm btn-outline" data-act="rd-ps-auto" title="Template size se auto-center margins">Auto</button></div>'+
    '<div class="cfg-row" style="margin-bottom:6px"><span class="cfg-label">Options</span><div class="togs">'+
      togOn('alignCenter','Align center')+
      tog('secHeader','Section header')+tog('cover','Cover page')+tog('group','Group by school')+
      tog('cutStack','Cut and stack')+num('stackSize','Stack size',1)+
      togOn('alignDots','Alignment dots')+togOn('pageNumbers','Page numbers')+tog('rotate90','Rotate 90°')+
    '</div></div>'+
    '<div class="cfg-label">Cut marks</div>'+
    '<div class="row">'+sel('cutMarks','Marks',[['none','None'],['trim3','Trim marks - 3']])+num('markLen','Mark length')+num('markWpx','Mark width (px)',1)+'<span class="sub">Trim corner marks sheet ke 4 kono pe</span></div>'+
    '<div class="cfg-label">Header — batch details (operator verification)</div>'+
    '<div class="row">'+togOn('header','Show header')+num('headerFromTop','From top')+txt('headerText','Text')+sel('headerAlign','Align',[['left','Left'],['center','Center'],['right','Right']])+'<span class="sub">Auto: client_name_date_time_totalsheet_totalcards (_ seperator, - se client alag) · page-to-page auto change · long side pe</span></div>'+
    '<div class="cfg-label">Footer</div>'+
    '<div class="row">'+togOn('footer','Show footer')+num('footerFromBottom','From bottom')+txt('footerText','Text')+'<span class="sub">## = sheet number</span>'+sel('footerAlign','Align',[['left','Left'],['center','Center'],['right','Right']])+'</div>'+
  '</div>';
}

function RD_screenPrint(){
  var locked = RD_instances.filter(function(i){ return i.proof && i.proof.locked; });
  if(!RD_state.printSchools){ RD_state.printSchools = RD_SCHOOLS.slice(0,3).map(function(x){return x.id;}); }
  var sel = RD_SCHOOLS.filter(function(x){ return RD_state.printSchools.indexOf(x.id) >= 0; });
  var totalCards = sel.reduce(function(n,x){ return n + x.cards; }, 0);
  var gates = [
    { ok: RD_job.dataLocked, label:'Data locked (teacher)', id:'VAL-E09 · data locked' },
    { ok: RD_job.designApproved, label:'Design selected + approved (principal)', id:'VAL-E10 · design approved' },
    { ok: (RD_job.payment==='received'||RD_job.credit), label:'Payment received OR vendor credit allowed', id:'MSG-31 · payment' },
    { ok: locked.length>0, label:'Proof locked (authoritative print source)', id:'VAL-E11' },
    { ok: sel.length>0, label:'At least one client selected', id:'W-13 scope' },
    { ok: true, label:'Proof current — no stale records', id:'MSG-30' },
    { ok: true, label:'Job quantity ≤ remaining order quantity', id:'MSG-31' },
    { ok: true, label:'Output checksum verified (integrity)', id:'MSG-42' }
  ].map(function(g){
    return '<div class="gate-row"><div class="gate-ic '+(g.ok?'ok':'bad')+'">'+(g.ok?ic('checkCircle'):ic('slash'))+'</div><div style="flex:1"><b style="font-size:13.5px">'+g.label+'</b><div class="cell-sub">'+g.id+'</div></div></div>';
  }).join('');
  var modes = [
    { id:'A', t:'Separate PDF per template', d:'Each design → its own print-ready PDF. Best for separate production batches.' },
    { id:'B', t:'One combined PDF', d:'All students in project order; page groups switch design.' },
    { id:'C', t:'Component-wise output', d:'Front PDF + Back PDF + Lanyard report + QR/barcode data report.' },
    { id:'G', t:'Gang / mixed sheet (bulk)', d:'Multi-client mixed imposition — 20 schools, 25 cards each, all different designs packed on shared sheets. Sheet + product size + card size aap select karo, up-count auto.' }
  ].map(function(m){
    return '<div class="mode'+(RD_state.printMode===m.id?' active':'')+'" data-act="rd-mode" data-id="'+m.id+'"><b>'+m.t+'</b><div class="mdesc">'+m.d+'</div></div>';
  }).join('');
  var schChips = RD_SCHOOLS.map(function(x){
    var on = RD_state.printSchools.indexOf(x.id) >= 0;
    return '<label class="rd-sch'+(on?' on':'')+'" data-act="rd-sch" data-id="'+x.id+'"><input type="checkbox"'+(on?' checked':'')+' tabindex="-1"> <b>'+RD_es(x.short)+'</b> '+RD_es(x.school)+' <span style="opacity:.7">·'+x.cards+'</span></label>';
  }).join('');
  var schbar = '<div class="rd-schbar"><button class="btn btn-sm btn-outline" data-act="rd-sch-all">Select all 20</button><button class="btn btn-sm btn-outline" data-act="rd-sch-none">Clear</button><span class="chip info">'+sel.length+' selected · '+totalCards+' cards</span></div>';
  var perSchool = sel.map(function(x){
    return '<tr><td><b>'+RD_es(x.short)+'</b> '+RD_es(x.school)+'</td><td>'+RD_es(x.design)+'</td><td class="num">'+x.cards+'</td><td><button class="btn btn-sm btn-outline" data-act="rd-print-sch" data-id="'+x.id+'">'+ic('printer')+'Print / Save PDF</button></td></tr>';
  }).join('');
  if(!RD_state.sheet){ RD_state.sheet = { product:'idcard', cardSize:'86x54', sheet:'a4', duplex:false, header:true, cover:false, group:false }; }
  if(!RD_state.sheet.product){ RD_state.sheet.product='idcard'; RD_state.sheet.sheet='a4'; RD_state.sheet.cardSize='86x54'; }
  /* Page Setup defaults (Windows-app mirror) — sirf missing fields set karo */
  var sd = RD_state.sheet, PDEF = { unit:'in', dpi:720, custom:false, customW:8.27, customH:11.69,
    orientation:'landscape', isSample:'No',
    marginL:0.20, marginR:0.20, marginT:0.20, marginB:0.20, hSpacing:0.00, vSpacing:0.00,
    alignCenter:true, cutStack:false, stackSize:100,
    cutMarks:'none', markLen:0.20, markWpx:1,
    header:true, headerFromTop:0.10, headerText:'', headerAlign:'left',
    footer:true, footerFromBottom:0.10, footerText:'Page ##', footerAlign:'right',
    alignDots:true, pageNumbers:true, rotate90:false, secHeader:false };
  Object.keys(PDEF).forEach(function(k){ if(sd[k] == null) sd[k] = PDEF[k]; });
  RD_applySaved(sd.product); /* PM saved print setting auto-load on open — baar-baar select na karna pade */
  if(sd.printPage == null) sd.printPage = 1;
  var impNow = RD_impose();
  var outBlock;
  if(RD_state.printMode === 'G'){
    /* --- LIVE preview: page navigation (Page X of N) --- */
    var gAll = RD_gangSheets(sel, RD_state.sheet, 0);
    var pTotal = gAll.cardSheets || 1;
    if(sd.printPage < 1) sd.printPage = 1; if(sd.printPage > pTotal) sd.printPage = pTotal;
    var pvOpts = Object.assign({}, sd, { _pageOnly: sd.printPage });
    var g = RD_gangSheets(sel, pvOpts, 0);
    var lay = (g.group?'per-client sheets':'mixed gang')+' · '+g.up+'-up';
    var upLabel = impNow.cols+' cols × '+impNow.rows+' rows = '+impNow.up+' per sheet';
    var u2 = (sd.unit==='in')?'in':'mm';
    var imposeTxt = upLabel+' · margins L'+sd.marginL+' R'+sd.marginR+' T'+sd.marginT+' B'+sd.marginB+' · spacing H'+sd.hSpacing+' V'+sd.vSpacing+' '+u2+' · DPI '+sd.dpi;
    var nav = '<div class="rd-schbar" style="margin:0 0 8px">'+
      '<button class="btn btn-sm btn-outline" data-act="rd-ps-page" data-v="-1"'+(sd.printPage<=1?' disabled':'')+'>‹ Prev</button>'+
      '<button class="btn btn-sm btn-outline" data-act="rd-ps-page" data-v="1"'+(sd.printPage>=pTotal?' disabled':'')+'>Next ›</button>'+
      '<span class="chip info">Page '+sd.printPage+' of '+pTotal+'</span>'+
      '<span class="chip success">● LIVE</span>'+
      '<span class="chip info">'+imposeTxt+'</span></div>';
    outBlock = '<div class="card" style="margin-top:18px"><div class="card-head"><div class="card-title">Gang sheet preview — mixed clients</div><span class="card-action chip success">● LIVE preview · updates as you type</span></div>'+
      nav+
      '<div style="margin-bottom:8px;font-size:12.5px;color:var(--on-surface-variant)"><b>'+sel.length+' clients</b> · <b>'+g.cards+' cards</b> · <b>'+gAll.total+' '+impNow.sheet.name+' sheets</b> ('+lay+'). Alag-alag designs ek hi sheet pe — gang imposition. Settings badlo, preview turant update hota hai. Print dialog se <b>Save as PDF</b> ya direct printer.</div>'+ g.html +'</div>';
  } else {
    outBlock = '<div class="card" style="margin-top:18px"><div class="card-head"><div class="card-title">Client-wise output (Mode A)</div><span class="card-action chip info">'+sel.length+' PDFs</span></div><div class="table-wrap"><table class="data"><thead><tr><th>Client / School</th><th>Design</th><th>Cards</th><th>Action</th></tr></thead><tbody>'+(perSchool||'<tr><td colspan="4" class="cell-sub">Select clients above</td></tr>')+'</tbody></table></div></div>';
  }
  var batches = RD_batches.map(function(b){
    return '<tr><td class="rd-drill" data-act="rd-drill" data-type="batch" data-id="'+b.id+'"><div class="cell-main">'+b.b+'</div></td><td class="num">'+b.cards+'</td><td>'+b.op+'</td><td>'+b.mach+'</td><td>'+RD_chip(b.st,b.st==='Printing'?'info':(b.st==='QC hold'?'warn':'success'))+'</td><td class="cell-sub">'+b.qc+'</td></tr>';
  }).join('');
  RD_state.printStep = RD_state.printStep || 1;
  var ps = RD_state.printStep, p = RD_prodById(RD_state.sheet.product), gateOk = !(gates.indexOf('<div class="gate-ic bad"')>=0);
  /* 5-step flow legend (reuses .rd-steps) */
  function stepbar(cur, labels){
    return '<div class="rd-steps">'+labels.map(function(s,idx){
      var cls = idx<cur?'done':(idx===cur?'now':'');
      var conn = (idx<labels.length-1)?'<div class="rd-step-conn '+(idx<cur?'done':'')+'"></div>':'';
      return '<div class="rd-step '+cls+'"><div class="dot">'+(idx<cur?'✓':(idx+1))+'</div><span>'+s+'</span></div>'+conn;
    }).join('')+'</div>';
  }
  var stepLabels = ['1 Product','2 Clients','3 Output mode','4 Print gate','5 Setup + preview'];
  /* Step 1 — product dropdown (name · ready-to-print qty) */
  var prodSel = '<div class="form-row"><div class="field"><label>Step 1.1 · Product type — product page se (name · ready qty)</label>'+
    '<select data-ps-key="product">'+RD_PRODUCTS.map(function(x){ return '<option value="'+x.id+'"'+(RD_state.sheet.product===x.id?' selected':'')+'>'+x.name+' — '+x.qty+' ready to print</option>'; }).join('')+'</select></div></div>';
  /* Step 1.2-1.5 — DYNAMIC sub-steps from Product Gallery (count per product varies; can increase/decrease) */
  var gprod = RD_prodById(RD_state.sheet.product);
  var subSteps = (gprod.gallery || []).map(function(g, gi){
    var subNo = '1.' + (gi + 2);
    var cur = RD_state.sheet['g_' + g.k];
    if(g.kind === 'seg'){
      if(!cur && g.opts.length) cur = g.opts[0][0];
      var seg = '<span class="seg">'+g.opts.map(function(o){ return '<span class="segbtn'+(cur===o[0]?' on':'')+'" data-act="rd-gallery" data-k="'+g.k+'" data-v="'+o[0]+'" tabindex="-1">'+o[1]+'</span>'; }).join('')+'</span>';
      return '<div class="cfg-row"><span class="cfg-label" style="min-width:130px">'+subNo+' · '+g.label+'</span><div class="togs">'+seg+'</div></div>';
    }
    var selOpts = g.opts.map(function(o){ return '<option value="'+o[0]+'"'+(cur===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('');
    if(!cur && g.opts.length) cur = g.opts[0][0];
    return '<div class="cfg-row"><span class="cfg-label" style="min-width:130px">'+subNo+' · '+g.label+'</span><div class="togs"><select data-gallery="'+g.k+'">'+selOpts+'</select></div></div>';
  }).join('') || '<div class="cell-sub">No additional attributes for this product.</div>';
  /* setup-page live preview (gang engine, independent of printMode) */
  var pvGAll = RD_gangSheets(sel, RD_state.sheet, 0);
  if(RD_state.sheet.printPage < 1) RD_state.sheet.printPage = 1; if(RD_state.sheet.printPage > (pvGAll.cardSheets||1)) RD_state.sheet.printPage = pvGAll.cardSheets || 1;
  var pvG = RD_gangSheets(sel, Object.assign({}, RD_state.sheet, { _pageOnly: RD_state.sheet.printPage }), 0);
  var pvTotal = pvGAll.cardSheets || 1;
  var pvNav = '<div class="rd-schbar" style="margin:0 0 8px"><button class="btn btn-sm btn-outline" data-act="rd-ps-page" data-v="-1"'+(RD_state.sheet.printPage<=1?' disabled':'')+'>‹ Prev</button><button class="btn btn-sm btn-outline" data-act="rd-ps-page" data-v="1"'+(RD_state.sheet.printPage>=pvTotal?' disabled':'')+'>Next ›</button><span class="chip info">Page '+RD_state.sheet.printPage+' of '+pvTotal+'</span><span class="chip success">● LIVE</span></div>';
  var batchCard = '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Batches</div><span class="card-action chip info">'+3+' active</span></div><div class="table-wrap"><table class="data"><thead><tr><th>Batch</th><th>Cards</th><th>Operator</th><th>Machine</th><th>Status</th><th>QC</th></tr></thead><tbody>'+batches+'</tbody></table></div></div>';
  /* selection page (steps 1-4) */
  var selection = stepbar(Math.min(ps-1,4), stepLabels)+
    '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Step 1 · Product type</div><span class="card-action chip info">dynamic sub-steps (1.2+) Product Gallery se</span></div>'+prodSel+'<div class="rd-sheetcfg" style="margin-top:12px">'+subSteps+'</div></div>'+
    '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Step 2 · Clients (schools) — jinhone order bheja</div><span class="card-action chip info">multi-select</span></div><div class="rd-sch-picker">'+schChips+'</div>'+schbar+'</div>'+
    '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Step 3 · Output mode</div><span class="card-action chip info">4 modes supported</span></div><div class="rd-mode">'+modes+'</div></div>'+
    '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">Step 4 · Print gate</div><span class="card-action chip '+(gateOk?'success':'danger')+'">'+(gateOk?'PASS':'BLOCKED')+'</span></div>'+
      '<div class="cell-sub" style="margin-bottom:10px">System setting — print PM tak tabhi jab: <b>data locked</b> → <b>design approved</b> → <b>payment received / credit</b>. Neeche simulate kar sakte ho.</div>'+
      '<div class="rd-sch-picker" style="margin-bottom:12px">'+
        '<span class="chip '+(RD_job.dataLocked?'success':'danger')+'" data-act="rd-job-toggle" data-k="dataLocked">'+(RD_job.dataLocked?'✓':'✕')+' Data locked</span>'+
        '<span class="chip '+(RD_job.designApproved?'success':'danger')+'" data-act="rd-job-toggle" data-k="designApproved">'+(RD_job.designApproved?'✓':'✕')+' Design approved</span>'+
        '<span class="chip '+(RD_job.payment==='received'||RD_job.credit?'success':'danger')+'" data-act="rd-job-pay">'+(RD_job.payment==='received'?'Payment received':(RD_job.credit?'Vendor credit':'Payment pending'))+'</span>'+
      '</div>'+
      '<div class="rd-gate">'+gates+'</div></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px"><button class="btn btn-primary" data-act="rd-step-goto" data-id="5">'+ic('printer')+'Next → Setup page (step 5)</button><span class="cell-sub">Print / Release actions setup page (step 5) pe hi hain — wahan gate status ke sath.</span></div>';
  /* setup page (step 5) — config left + live preview right (side screen) */
  var setupPage = stepbar(4, stepLabels)+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><button class="btn btn-sm btn-outline" data-act="rd-step-goto" data-id="1">← Back to selection</button><span class="chip success">● LIVE preview — settings badlo, side screen pe image jaisa update hota rahega</span></div>'+
    '<div class="grid-12 rd-setup-grid">'+
        '<div class="span-5"><div class="card"><div class="card-head"><div class="card-title">Print setup — unit · DPI · page · margins · options · cut marks · header</div><span class="card-action chip info">'+p.name+' · '+sel.length+' clients</span></div><div class="rd-sheetcfg">'+RD_pageSetup()+'</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px"><span class="chip '+(gateOk?'success':'danger')+'">Gate '+(gateOk?'PASS':'BLOCKED')+'</span><button class="btn btn-primary" data-act="rd-bulk"'+(!gateOk?' disabled title="Gate pass karo phir print"':'')+'>'+ic('printer')+'Print PDF</button><button class="btn btn-outline" data-act="rd-pdf-editable"'+(!gateOk?' disabled title="Gate pass karo phir download"':'')+'>'+ic('edit')+'PDF · Editable (layered)</button><button class="btn btn-outline" data-act="rd-pdf-flatten"'+(!gateOk?' disabled title="Gate pass karo phir download"':'')+'>'+ic('image')+'PDF · Flatten</button><button class="btn btn-outline" data-act="rd-ps-save-setting">'+ic('save')+'Save Setting</button>'+(RD_savedLabel(RD_state.sheet.product)?('<span class="chip info">'+RD_savedLabel(RD_state.sheet.product)+'</span>'):'')+'</div></div></div>'+
      '<div class="span-7"><div class="card"><div class="card-head"><div class="card-title">Template live preview — '+RD_sheetById(RD_state.sheet.sheet).name+' · '+impNow.cols+'×'+impNow.rows+' = '+impNow.up+'-up ('+impNow.pw+'×'+impNow.ph+' mm)</div><span class="card-action chip success">● LIVE</span></div>'+pvNav+pvG.html+'</div></div>'+
    '</div>';
  return RD_pageHead('Print Engine · Multi-client','W-13 — 5-step flow: Product → Clients → Output mode → Print gate → Setup page (+ live preview). Mode G packs <b>alag-alag designs</b> onto shared sheets for daily bulk printing.')+
    (ps>=5 ? setupPage : selection);
}
/* ---------- Change control (post-lock) ---------- */
function RD_screenChange(){
  var list = RD_state.changeReqs.map(function(c){
    var i = RD_instById(c.instanceId);
    var tone = c.status==='Approved'?'success':(c.status==='Rejected'?'danger':(c.status==='Raised'?'warn':'info'));
    return '<div class="rd-cr"><div class="cr-head"><div><b>'+c.id+' · '+RD_es(c.type)+'</b><div class="cell-sub">'+c.instanceId+' · '+RD_es(c.by)+' · '+c.at+'</div></div>'+RD_chip(c.status,tone)+'</div>'+
      '<div class="cell-sub">'+RD_es(c.reason)+'</div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'+RD_chip(c.records,'primary')+(c.evidence?'<span class="rd-tag">'+RD_es(c.evidence)+'</span>':'')+
      (c.status==='Raised'?'<button class="btn btn-sm btn-outline" data-act="rd-change-decide" data-id="'+c.id+'" data-v="Approve">'+ic('check')+'Approve</button><button class="btn btn-sm btn-outline" data-act="rd-change-decide" data-id="'+c.id+'" data-v="Reject">Reject</button>':'')+'</div></div>';
  }).join('');
  return RD_pageHead('Change Control','A locked proof is immutable. Post-lock changes (design, rule, variable placement, data) go through an approved change request → new proof version → re-approval (Design Studio VDP ch16, A-32/A-33, MSG-47/48).', null)+
    '<div class="banner warn" style="margin-bottom:18px">'+ic('alert')+'<div><b>Locked = approved project-output snapshot.</b> Ordinary editing is blocked. Supplementary proof for limited records via change request; full re-approval for design changes. After printing starts, reprint approval + audit applies.</div></div>'+
    '<div class="rd-stack">'+(list||'<div class="empty">'+ic('clipboard')+'<div class="empty-title">No change requests</div></div>')+'</div>'+
    '<div class="card" style="margin-top:18px"><div class="card-head"><div class="card-title">Raise a change request</div><span class="card-action chip info">locked instances only</span></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap">'+RD_instances.filter(function(i){return i.status==='Locked';}).map(function(i){ return '<button class="btn btn-outline" data-act="rd-raise-change" data-id="'+i.id+'">'+ic('edit')+'Raise on '+i.id+'</button>'; }).join('')+'</div></div>';
}

/* ---------- Upgrade actions ---------- */
function RD_toggleFav(id){ RD_state.favs[id] = !RD_state.favs[id]; RD_render(); }
function RD_markRecent(id){ if (RD_state.recent.indexOf(id)<0){ RD_state.recent.unshift(id); RD_state.recent=RD_state.recent.slice(0,4); } }
function RD_assignRemaining(){ W_toast('Remaining unassigned records explicitly assigned to the selected design (no implicit default)'); RD_render(); }
function RD_pdfFlatten(){
  var ids = RD_state.printSchools || [];
  var sel = RD_SCHOOLS.filter(function(x){ return ids.indexOf(x.id) >= 0; });
  if(!sel.length){ W_toast('Koi client select nahi — pehle schools choose karo.', 'warn'); return; }
  var o = RD_state.sheet || {}, g = RD_gangSheets(sel, o, 0), im = RD_impose();
  var el = RD_el('rdBulkSheets');
  if(!el){ W_toast('Print container nahi mila.', 'warn'); return; }
  el.innerHTML = g.html; el.style.display = 'block';
  /* html2canvas ko rendered element chahiye — print area off-screen render karo (capture ke liye) */
  var area = RD_el('rdBulkPrintArea');
  var prevDisp = area ? area.style.display : '';
  var prevPos = area ? area.style.position : '';
  var prevLeft = area ? area.style.left : '';
  if(area){ area.style.display = 'block'; area.style.position = 'absolute'; area.style.left = '-9999px'; area.style.top = '0'; }
  var jsPDFLib = (window.jspdf && window.jspdf.jsPDF);
  if(!jsPDFLib || !window.html2canvas){ if(area){ area.style.display=prevDisp; area.style.position=prevPos; area.style.left=prevLeft; } W_toast('PDF lib load nahi hui — print dialog khol raha hoon.', 'warn'); window.print(); return; }
  W_toast('Flatten PDF ban raha hai...', 'info');
  html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(function(canvas){
    var pw = im.sheetW, ph = im.sheetH;
    var pdf = new jsPDFLib({ unit: 'mm', format: [pw, ph], orientation: (pw > ph ? 'landscape' : 'portrait') });
    var pxPerMm = canvas.width / pw;
    var pageSlicePx = Math.max(1, Math.round(ph * pxPerMm));
    var numPages = Math.max(1, Math.ceil(canvas.height / pageSlicePx));
    var slice = document.createElement('canvas');
    slice.width = canvas.width; slice.height = pageSlicePx;
    var sctx = slice.getContext('2d');
    for (var i = 0; i < numPages; i++) {
      if (i > 0) pdf.addPage();
      sctx.clearRect(0, 0, slice.width, slice.height);
      sctx.drawImage(canvas, 0, i * pageSlicePx, canvas.width, pageSlicePx, 0, 0, canvas.width, pageSlicePx);
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, ph);
    }
    var fname = 'edumid-flatten-' + (im.product.name || 'print').replace(/[^a-z0-9]+/gi, '-') + '-' + new Date().toISOString().slice(0, 10) + '.pdf';
    pdf.save(fname);
    W_toast('Flatten PDF download: ' + fname, 'success');
    if(area){ area.style.display=prevDisp; area.style.position=prevPos; area.style.left=prevLeft; }
    RD_render();
  }).catch(function(){ if(area){ area.style.display=prevDisp; area.style.position=prevPos; area.style.left=prevLeft; } W_toast('PDF fail — print dialog khol raha hoon.', 'warn'); window.print(); });
}
/* Editable (layered) PDF: live vector text + shapes, selectable/editable in a PDF editor */
function RD_pdfEditable(){
  var ids = RD_state.printSchools || [];
  var sel = RD_SCHOOLS.filter(function(x){ return ids.indexOf(x.id) >= 0; });
  if(!sel.length){ W_toast('Koi client select nahi — pehle schools choose karo.', 'warn'); return; }
  var jsPDFLib = (window.jspdf && window.jspdf.jsPDF);
  if(!jsPDFLib){ W_toast('PDF lib load nahi hui.', 'warn'); return; }
  var o = RD_state.sheet || {}, im = RD_impose();
  var pw = im.sheetW, ph = im.sheetH, cols = im.cols, rows = im.rows;
  var pdf = new jsPDFLib({ unit: 'mm', format: [pw, ph], orientation: (pw > ph ? 'landscape' : 'portrait') });
  var mL = im.mL, mR = im.mR, mT = im.mT, mB = im.mB;
  var availW = im.uw, availH = im.uh;
  var gW = availW / cols, gH = availH / rows;
  var totalCards = sel.reduce(function(n, x){ return n + x.cards; }, 0);
  var pages = Math.max(1, Math.ceil(totalCards / (cols * rows)));
  var cardN = 0;
  for (var pg = 0; pg < pages; pg++) {
    if (pg > 0) pdf.addPage();
    /* vector cut marks / grid */
    pdf.setDrawColor(210); pdf.setLineWidth(0.2);
    for (var c = 0; c <= cols; c++) pdf.line(mL + c * gW, mT, mL + c * gW, mT + availH);
    for (var r = 0; r <= rows; r++) pdf.line(mL, mT + r * gH, mL + availW, mT + r * gH);
    /* page header (live text) */
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); pdf.setTextColor(30, 30, 30);
    pdf.text('EdumID bulk print · editable (layered) · ' + (im.product.name || 'card'), 5, 4);
    pdf.setFontSize(6); pdf.setTextColor(120);
    pdf.text('page ' + (pg + 1) + '/' + pages + ' · ' + cols + '×' + rows + ' grid · ' + im.sheet.name, 5, 7);
    /* cells */
    for (var i = 0; i < cols * rows; i++) {
      if (cardN >= totalCards) break;
      var school = null, cum = 0;
      for (var s = 0; s < sel.length; s++) { if (cardN < cum + sel[s].cards) { school = sel[s]; break; } cum += sel[s].cards; }
      var col = i % cols, row = Math.floor(i / cols);
      var cx = mL + col * gW + (gW - im.effW) / 2;
      var cy = mT + row * gH + (gH - im.effH) / 2;
      /* card vector outline */
      pdf.setDrawColor(60); pdf.setLineWidth(0.35);
      pdf.roundedRect(cx, cy, im.effW, im.effH, 1.5, 1.5, 'S');
      /* header band (vector fill) */
      var band = Math.max(4, im.effH * 0.24);
      pdf.setFillColor(79, 91, 213); pdf.rect(cx, cy, im.effW, band, 'F');
      /* live editable text */
      pdf.setTextColor(255, 255, 255); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(6.5);
      var t1 = (im.product.name || 'card').slice(0, 30);
      pdf.text(t1, cx + 1.5, cy + band * 0.55);
      pdf.setTextColor(30, 30, 30); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(5.5);
      var y = cy + band + 3;
      if (school) {
        pdf.text((school.short || school.name || '').slice(0, 40), cx + 1.5, y); y += 3;
        pdf.text(school.design || '', cx + 1.5, y); y += 3;
        pdf.text('cards: ' + school.cards, cx + 1.5, y);
      }
      cardN++;
    }
  }
  var fname = 'edumid-edit-' + (im.product.name || 'print').replace(/[^a-z0-9]+/gi, '-') + '-' + new Date().toISOString().slice(0, 10) + '.pdf';
  pdf.save(fname);
  W_toast('Editable (layered) PDF download: ' + fname, 'success');
}
/* ---- PM print-setting presets: save/load page size + alignment + margins + cut marks per product ---- */
var RD_PSAVE_KEYS = ['sheet','custom','customW','customH','orientation','marginL','marginR','marginT','marginB','hSpacing','vSpacing','alignCenter','cutStack','stackSize','cutMarks','markLen','markWpx','alignDots','pageNumbers','rotate90','secHeader','unit','dpi','header','headerFromTop','headerText','headerAlign','footer','footerFromBottom','footerText','footerAlign','isSample'];
function RD_savedKey(p){ return 'edumid_printsetting_' + (p || 'idcard'); }
function RD_getSaved(p){ try { return JSON.parse(localStorage.getItem(RD_savedKey(p)) || 'null'); } catch(e){ return null; } }
function RD_saveSetting(){
  if(!RD_state.sheet) return;
  var p = RD_state.sheet.product || 'idcard';
  var out = { product: p, savedAt: new Date().toISOString() };
  RD_PSAVE_KEYS.forEach(function(k){ if(RD_state.sheet[k] != null) out[k] = RD_state.sheet[k]; });
  try { localStorage.setItem(RD_savedKey(p), JSON.stringify(out)); } catch(e){}
  W_toast('Print setting saved for ' + p + ' — is product ke liye ab auto-load hoga.', 'success');
  RD_render();
}
function RD_applySaved(p){
  var s = RD_getSaved(p); if(!s || !RD_state.sheet) return false;
  var hit = 0;
  RD_PSAVE_KEYS.forEach(function(k){ if(s[k] != null){ RD_state.sheet[k] = s[k]; hit++; } });
  return hit > 0;
}
function RD_savedLabel(p){
  var s = RD_getSaved(p); if(!s) return '';
  return 'saved ' + (s.savedAt || '').slice(0,10) + ' · ' + (s.sheet || '') + ' · cut:' + (s.cutMarks || 'none');
}
function RD_release(){ W_toast('Released to Production Manager (MSG-34)'); RD_render(); }
function RD_changeDecide(id, v){
  var c = RD_state.changeReqs.filter(function(x){ return x.id===id; })[0];
  if (c){ c.status = v; c.decidedAt = new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); }
  W_toast('Change request '+id+' '+(v==='Approve'?'approved — new proof version + re-approval (MSG-48)':'rejected (MSG-48)')); RD_render();
}
function RD_raiseChange(id){
  var i = RD_instById(id); if (!i) return;
  var cid = 'CR-' + (500 + RD_state.changeReqs.length);
  RD_state.changeReqs.unshift({ id:cid, instanceId:id, type:'Design change (post-lock)', reason:'Enter reason and affected records (change-request dialog A-33)', records:'—', by:'Principal · ABC Public School', at:new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}), status:'Raised' });
  W_toast('Change request '+cid+' raised (MSG-47)'); RD_render();
}

function RD_render(){
  if (!RD_roleHas(RD_state.tab)) RD_state.tab = RD_role().screens[0];
  var nav = RD_el('rdNav'); if (nav) nav.innerHTML = RD_nav();
  var view = RD_el('rdView');
  var map = { mydesigns:RD_screenMyDesigns, master:RD_screenMaster, gallery:RD_screenGallery, rendercore:RD_screenRenderCore, autolayout:RD_screenAutoLayout, projects:RD_screenProjects, instances:RD_screenInstances, compat:RD_screenCompat, matrix:RD_screenMatrix, rules:RD_rulesScreen, registry:RD_screenRegistry, csv:RD_screenCsv, validation:RD_screenValidation, auto:RD_screenAuto, print:RD_screenPrint, change:RD_screenChange, datamodel:RD_screenDataModel, perms:RD_screenPerms, matall:RD_screenMatAll, tickets:RD_screenTickets, qa:RD_screenQA, decisions:RD_screenDecisions };
  RD_state.wid = RD_WID[RD_state.tab]||'';
  /* Production role: Render Core + Auto Layout = read-only reference cards (Print Manager operate nahi karta) */
  var body = (RD_state.role==='production' && (RD_state.tab==='rendercore'||RD_state.tab==='autolayout')) ? RD_productionRef(RD_state.tab) : (map[RD_state.tab]||RD_screenMyDesigns)();
  view.innerHTML = RD_flowBar() + body;
  var title = { mydesigns:'Reusable Design Library', master:'Master Library', gallery:'Template Gallery', rendercore:'Render Core (DV1)', autolayout:'Auto Layout Engine', projects:'Projects', instances:'Project Instances', compat:'Compatibility Engine', matrix:'Compatibility Matrix', rules:'Rule Builder (Assignment)', registry:'Field Registry', csv:'Zero-Mapping CSV', validation:'Validation', auto:'Auto Data Builder', print:'Print Engine', change:'Change Control', datamodel:'Data Model (proposed)', perms:'Permissions (PRS §9)', matall:'Permission Matrix 16×22', tickets:'Support Tickets (ch21)', qa:'QA Pack (ch29)', decisions:'Open Decisions (ch30)' }[RD_state.tab]||'Reusable Design Library';
  RD_el('rdPageTitle').textContent = title;
  // refresh theme icon buttons
  var cur = document.documentElement.getAttribute('data-theme');
  var tb = document.querySelector('[data-act="toggle-theme"]'); if (tb) tb.innerHTML = ic(cur==='dark'?'sun':'moon');
  var nm = document.querySelector('[data-act="toggle-nav"]'); if (nm) nm.innerHTML = ic('menu');
  var tr = document.querySelector('[data-act="toggle-rail"]'); if (tr) tr.innerHTML = ic('sliders');
  // role switcher active state
  Array.prototype.forEach.call(document.querySelectorAll('.rd-role'), function(b){ b.classList.toggle('on', b.getAttribute('data-role')===RD_state.role); });
}

/* ---------- Modals ---------- */
function RD_openCreate(){
  RD_el('rdCreateBody').innerHTML =
    '<div class="form-row"><div class="field"><label>Design name</label><input data-rd="c-name" placeholder="e.g. Classic Blue"></div>'+
    '<div class="field"><label>Design code</label><input data-rd="c-code" placeholder="VND-STD-03"></div></div>'+
    '<div class="form-row"><div class="field"><label>Category</label><select data-rd="c-cat"><option>Student ID Card</option><option>Teacher ID Card</option><option>Staff ID Card</option><option>Driver ID Card</option></select></div>'+
    '<div class="field"><label>Card size</label><select data-rd="c-size"><option>85.6 × 54 mm (CR80)</option><option>90 × 54 mm</option></select></div></div>'+
    '<div class="field"><label>Owner</label><input value="V-201 · Rahul Verma (vendor)" disabled><div class="hint">Vendor-owned — only your library and your authorized projects can use it.</div></div>';
  W_openModal('rdModalCreate');
}
function RD_openUse(designId){
  var d = RD_byId(designId); if (!d) return;
  var rev = RD_curRev(d);
  var opts = RD_projects.map(function(p){
    var c = RD_compat(d, rev, p.form);
    return '<option value="'+p.id+'"'+(RD_state.projectId===p.id?' selected':'')+'>'+RD_es(p.name)+' · '+RD_GRADE_LBL[c.grade]+'</option>';
  }).join('');
  RD_el('rdUseBody').innerHTML =
    '<div class="banner info" style="margin-bottom:16px">'+ic('layers')+'<div><strong>'+RD_es(d.name)+' · rev '+rev.v+'</strong>Using it in a project creates a <b>Project Design Instance</b> — an independent snapshot of this revision. Later master edits never change it.</div></div>'+
    '<div class="field"><label>Use in project</label><select data-rd="use-project">'+opts+'</select></div>'+
    '<div class="field"><label>Applicability (optional now, editable later)</label><select data-rd="use-app"><option>All students</option><option>Selected classes</option><option>Field-based rule</option></select></div>';
  RD_state.selDesignId = designId;
  W_openModal('rdModalUse');
}
function RD_openAuto(){
  var proj = RD_projById(RD_state.projectId) || RD_projects[0];
  RD_el('rdAutoBody').innerHTML =
    '<div class="field"><label>Project</label><select data-rd="auto-project">'+RD_projects.map(function(p){return '<option value="'+p.id+'"'+(p.id===proj.id?' selected':'')+'>'+RD_es(p.name)+'</option>';}).join('')+'</select></div>'+
    '<div class="field"><label>Fields to include</label><div class="banner info" style="padding:10px 12px">'+ic('info')+'<div>Building from all enabled Form Settings fields. Customize the suggestion after it opens in the designer.</div></div></div>'+
    RD_autoLayout(proj).map(function(r){ return '<div class="rd-layout-row"><span class="rd-zone">'+RD_es(r.zone)+'</span><div>'+RD_es(r.el)+'</div></div>'; }).join('');
  W_openModal('rdModalAuto');
}

/* ---------- Instance actions ---------- */
function RD_toggleDetail(id){ RD_state.openInst = (RD_state.openInst===id)?null:id; RD_render(); }
function RD_mapOverride(instId, fieldKey, newKey){
  var i = RD_instById(instId); if (!i) return;
  var m = (i.mappings||[]).filter(function(x){ return x.t===fieldKey; })[0]; if (!m) return;
  m.p = newKey||''; m.src = 'manual';
  var d = RD_byId(i.templateId);
  var rev = d.revisions.filter(function(r){ return r.v===i.sourceRevision; })[0]||RD_curRev(d);
  var fd = rev.fieldDefs.filter(function(x){ return x.key===fieldKey; })[0];
  var pf = newKey ? RD_projById(i.projectId).form.fields.filter(function(x){ return x.key===newKey; })[0] : null;
  m.status = !pf ? (fd? (fd.required?'missing':'optional-missing') : 'optional-missing')
    : (fd.type==='system' ? 'system' : (pf.type!==fd.type ? 'incompatible' : 'mapped'));
  RD_render();
}
function RD_ruleApply(id){
  var i = RD_instById(id); if (!i) return;
  var f=document.querySelector('[data-rd-rule-f="'+id+'"]'), o=document.querySelector('[data-rd-rule-o="'+id+'"]'), v=document.querySelector('[data-rd-rule-v="'+id+'"]');
  if (!f||!o||!v||!v.value.trim()){ W_toast('Pick a field and value'); return; }
  i.rule = { field:f.value, op:o.value, values:v.value.split(',').map(function(s){return s.trim();}).filter(Boolean) };
  W_toast('Rule updated — matches '+RD_num(RD_ruleMatchCount(i.rule,RD_projById(i.projectId)))+' students'); RD_render();
}
function RD_genProof(id){
  var i = RD_instById(id); if (!i) return;
  var p = RD_projById(i.projectId);
  if (!i.rule){ W_toast('Set an applicability rule first'); return; }
  var n = RD_ruleMatchCount(i.rule,p);
  i.status = 'Proof Pending';
  i.proof = { rev:1, generated:new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}), assigned:n, unassigned:Math.max(0,p.students-n), conflicts:0, batch:'PB-'+Math.floor(8800+Math.random()*200), cards:n, printed:'—', reprinted:0 };
  W_toast('Proof generated — '+RD_num(n)+' cards'); RD_render();
}
function RD_lock(id){
  var i = RD_instById(id); if (!i) return;
  if (!i.rule){ W_toast('Add an applicability rule before locking proof'); return; }
  if (RD_ruleConflict(i.rule,id)){ W_toast('Resolve the rule conflict before locking'); return; }
  i.status='Locked'; i.lockedAt = new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
  if (!i.proof) i.proof = { rev:1, generated:i.lockedAt, assigned:RD_ruleMatchCount(i.rule,RD_projById(i.projectId)), unassigned:0, conflicts:0, batch:'PB-'+Math.floor(8800+Math.random()*200), cards:0, printed:'—', reprinted:0 };
  if (i.revLog) i.revLog.push({v:i.instanceRev, at:i.lockedAt, note:'Proof generated and locked.'});
  W_toast('Proof locked — '+i.id+' is now the immutable print source'); RD_render();
}
function RD_reprint(id){
  var i = RD_instById(id); if (!i) return;
  if (i.proof){ i.proof.reprinted++; i.proof.printed='—'; }
  W_toast('Reprint requested for '+id); RD_render();
}
function RD_gotoPrint(id){ W_toast(i_show(id)+' queued to production print (PM console)'); }
function RD_gotoCompat(){ RD_state.tab='compat'; RD_render(); }
function i_show(id){ var i=RD_instById(id); return i?RD_es(i.id):id; }

/* ---------- Design revision-history modal ---------- */
function RD_openDesign(id){
  var d = RD_byId(id); if (!d) return;
  var revs = d.revisions.slice().reverse().map(function(r){
    return '<div class="tl-item"><div class="tl-dot '+(r.status==='Published'?'success':'')+'"></div><div class="tl-title">rev '+r.v+' · '+r.status+'</div>'+
      '<div class="tl-meta">'+RD_es(r.created)+' · '+r.fieldDefs.length+' fields — '+RD_es(r.log||'no change note')+'</div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">'+r.fieldDefs.map(function(fd){ return '<span class="chip '+(fd.required?'danger':'')+'" style="height:22px;font-size:11px">'+RD_es(fd.label)+' · '+fd.type+'</span>'; }).join('')+'</div></div>';
  }).join('');
  RD_el('rdDesignBody').innerHTML =
    '<div class="kv" style="margin-bottom:12px"><dt>Code</dt><dd>'+RD_es(d.code)+'</dd><dt>Owner</dt><dd>'+RD_es(d.ownerName)+'</dd><dt>Category</dt><dd>'+RD_es(d.category)+'</dd><dt>Card</dt><dd>'+RD_es(d.w)+'×'+RD_es(d.h)+' mm · '+RD_es(d.orient)+'</dd></div>'+
    '<div class="timeline">'+revs+'</div>';
  RD_el('rdDesignTitle').textContent = d.name+' — revision history';
  W_openModal('rdModalDesign');
}

/* ---------- Actions ---------- */
function RD_publish(id){
  var d = RD_byId(id); if (!d) return;
  d.status='Published';
  var rev = RD_curRev(d); if (rev) rev.status='Published';
  W_toast(d.name+' published — revision frozen (BR-073)'); RD_render();
}
function RD_createSave(){
  var name = document.querySelector('[data-rd="c-name"]').value.trim();
  var code = document.querySelector('[data-rd="c-code"]').value.trim();
  if (!name){ W_toast('Enter a design name'); return; }
  var id = 'TD-' + (300 + RD_designs.filter(function(d){return d.owner==='vendor';}).length);
  RD_designs.push({ id:id, code:code||('VND-'+(200+RD_designs.length)), name:name, owner:'vendor', ownerName:'V-201 · Rahul Verma', category:'Student ID Card', product:'Student ID Card', w:'85.6', h:'54', orient:'Landscape', frontBack:'Front + Back', tint:'#4F5BD5', status:'Draft',
    revisions:[ { v:1, status:'Draft', created:new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}), fieldDefs:[ RD_fd('full_name','Student Name','text',true), RD_fd('photo','Student Photo','image',true), RD_fd('qr_token','QR Code','system',true) ] } ] });
  W_closeModal(); W_toast('Draft saved to My Design Library'); RD_state.tab='mydesigns'; RD_render();
}
function RD_useConfirm(){
  var pId = document.querySelector('[data-rd="use-project"]').value;
  var d = RD_byId(RD_state.selDesignId); if (!d) return;
  var rev = RD_curRev(d); var proj = RD_projById(pId);
  var id = 'PDI-' + String(RD_instances.length+1).padStart(2,'0');
  RD_instances.push({ id:id, projectId:pId, templateId:d.id, sourceRevision:rev.v, instanceRev:1, status:'Configured', created:new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}), mappings:[], rule:null });
  RD_markRecent(d.id);
  W_closeModal(); W_toast('Instance '+id+' created — snapshot of '+d.name+' rev '+rev.v);
  RD_state.projectId=pId; RD_state.tab='instances'; RD_render();
}
function RD_addRule(id){
  var i = RD_instById(id); if (!i) return;
  var proj = RD_projById(i.projectId);
  var fields = proj.form.fields.filter(function(f){ return f.enabled; });
  var fsel = fields.map(function(f){ return '<option value="'+f.key+'" data-type="'+f.type+'">'+RD_es(f.label)+' ('+RD_es(f.type)+')</option>'; }).join('');
  var html = '<div class="field"><label>Field</label><select data-rd="r-field" id="rdRuleField">'+fsel+'</select></div>'+
    '<div class="field"><label>Operator</label><select data-rd="r-op" id="rdRuleOp"></select></div>'+
    '<div class="field"><label>Value(s)</label><input data-rd="r-val" placeholder="e.g. Class 1, 2, 3"></div>'+
    '<div class="banner info" id="rdRulePreview">'+ic('info')+'<div>Pick a field to preview the matching count.</div></div>';
  RD_el('rdUseBody').innerHTML = html;
  RD_el('rdUseBody').parentNode.querySelector('.modal-title').textContent = 'Applicability rule · '+i.id;
  RD_el('rdUseBody').parentNode.querySelector('.modal-foot').innerHTML =
    '<button class="btn btn-outline" data-act="close-modal">Cancel</button><button class="btn btn-primary" data-act="rd-rule-save" data-id="'+id+'">'+ic('check')+'Save rule</button>';
  var field = RD_el('rdRuleField');
  var setOps = function(){ var t = field.options[field.selectedIndex].getAttribute('data-type'); var op = RD_el('rdRuleOp'); op.innerHTML = RD_opsFor(t).map(function(o){ return '<option>'+o+'</option>'; }).join(''); };
  setOps(); field.onchange = setOps;
  field.onchange = function(){ setOps(); RD_rulePreview(id); };
  RD_el('rdRuleOp').onchange = function(){ RD_rulePreview(id); };
  RD_el('rdRuleOp'); document.querySelector('[data-rd="r-val"]').oninput = function(){ RD_rulePreview(id); };
  RD_el('rdRuleOp'); // no-op
  RD_rulePreview(id);
  W_openModal('rdModalUse');
}
function RD_rulePreview(id){
  var f = document.querySelector('[data-rd="r-field"]'), o = document.querySelector('[data-rd="r-op"]'), v = document.querySelector('[data-rd="r-val"]');
  if (!f) return;
  var rule = { field:f.value, op:o?o.value:'', values:(v&&v.value?v.value.split(',').map(function(s){return s.trim();}).filter(Boolean):[]) };
  var proj = RD_projById(RD_instById(id).projectId);
  var n = RD_ruleMatchCount(rule, proj);
  var box = RD_el('rdRulePreview');
  if (box) box.innerHTML = ic('info')+'<div>Matches <b>'+RD_num(n)+'</b> of '+RD_num(proj.students)+' students.'+(RD_ruleConflict(rule,id)?' <span style="color:var(--danger)">⚠ overlaps another design\u2019s rule.</span>':'')+'</div>';
}
function RD_ruleSave(id){
  var f = document.querySelector('[data-rd="r-field"]'), o = document.querySelector('[data-rd="r-op"]'), v = document.querySelector('[data-rd="r-val"]');
  if (!f || !v || !v.value.trim()){ W_toast('Pick a field and value'); return; }
  var i = RD_instById(id);
  i.rule = { field:f.value, op:o.value, values:v.value.split(',').map(function(s){return s.trim();}).filter(Boolean) };
  W_closeModal(); W_toast('Applicability rule saved for '+i.id); RD_render();
}
function RD_lock(id){
  var i = RD_instById(id); if (!i) return;
  if (!i.rule){ W_toast('Add an applicability rule before locking proof'); return; }
  i.status='Locked';
  W_toast('Proof locked — '+i.id+' is now the authoritative print source'); RD_render();
}
function RD_newRev(id){
  var d = RD_byId(id); if (!d) return;
  var rev = RD_curRev(d);
  var next = { v:rev.v+1, status:'Draft', created:new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}), fieldDefs:rev.fieldDefs.slice() };
  d.revisions.push(next); d.status='Draft';
  W_toast('Created v'+next.v+' draft — previous published revision stays frozen'); RD_render();
}

function buildDom(){ return `<div class="app" id="app">
  <aside class="sidebar">
    <div class="brand"><div class="brand-mark">E</div><div class="brand-text"><div class="brand-name">EdumID</div><div class="brand-sub">Vendor · Design Studio</div></div></div>
    <nav class="nav-scroll" id="rdNav"></nav>
    <div class="sidebar-foot"><div class="avatar">VR</div><div class="sidebar-foot-text"><div class="sidebar-foot-name">Rahul Verma</div><div class="sidebar-foot-role">Main Vendor · V-201</div></div></div>
  </aside>
  <header class="topbar">
    <button class="icon-btn" data-act="toggle-nav" aria-label="Menu"></button>
    <div class="page-title" id="rdPageTitle">Reusable Design Library</div>
    <div class="rd-roles" id="rdRoles">
      <button class="rd-role" data-act="rd-role" data-role="designer">Designer</button>
      <button class="rd-role" data-act="rd-role" data-role="owner">Project Owner</button>
      <button class="rd-role" data-act="rd-role" data-role="production">Production</button>
      <button class="rd-role" data-act="rd-role" data-role="govern">Governance</button>
    </div>
    <div class="topbar-actions">
      <button class="icon-btn" data-act="toggle-theme" aria-label="Toggle theme"></button>
      <button class="icon-btn" data-act="toggle-rail" aria-label="Collapse sidebar"></button>
    </div>
  </header>
  <main class="content" id="rdView"></main>
</div>
<div class="rd-drawer-ovl" id="rdDrawerOvl" data-act="rd-drawer-close"></div>
<div class="rd-drawer" id="rdDrawer" role="dialog" aria-modal="true" aria-label="Detail">
  <div class="rd-drawer-head">
    <div class="rd-dtitle" id="rdDrawerTitle"><h2></h2><p></p></div>
    <button class="icon-btn" data-act="rd-drawer-close" aria-label="Close detail">✕</button>
  </div>
  <div class="rd-drawer-body" id="rdDrawerBody"></div>
  <div class="rd-drawer-foot" id="rdDrawerFoot"></div>
</div>

<div class="modal-scrim" id="rdModalCreate"><div class="modal"><div class="modal-head"><div><div class="modal-title">New reusable design</div><div class="card-sub">My Design Library · vendor-owned · <span class="chip info">W-04 Create wizard</span></div></div></div><div class="modal-body" id="rdCreateBody"></div><div class="modal-foot"><button class="btn btn-outline" data-act="close-modal">Cancel</button><button class="btn btn-primary" data-act="create-save">Save draft</button></div></div></div>
<div class="modal-scrim" id="rdModalUse"><div class="modal"><div class="modal-head"><div><div class="modal-title">Use design in project</div><div class="card-sub">Creates a Project Design Instance (snapshot) · <span class="chip info">DL-05 Use in project</span></div></div></div><div class="modal-body" id="rdUseBody"></div><div class="modal-foot"><button class="btn btn-outline" data-act="close-modal">Cancel</button><button class="btn btn-primary" data-act="use-confirm">Create instance</button></div></div></div>
<div class="modal-scrim" id="rdModalAuto"><div class="modal"><div class="modal-head"><div><div class="modal-title">Auto Data Builder</div><div class="card-sub">Suggest a layout from project fields · <span class="chip info">W-17 Auto Data Builder</span></div></div></div><div class="modal-body" id="rdAutoBody"></div><div class="modal-foot"><button class="btn btn-outline" data-act="close-modal">Close</button><button class="btn btn-primary" data-act="auto-apply">Send to designer</button></div></div></div>
<div class="modal-scrim" id="rdModalDesign"><div class="modal"><div class="modal-head"><div><div class="modal-title" id="rdDesignTitle">Design — revision history</div><div class="card-sub">Reusable design · published revisions are immutable (BR-073) · <span class="chip info">DL-01 Publish revision</span></div></div></div><div class="modal-body" id="rdDesignBody"></div><div class="modal-foot"><button class="btn btn-outline" data-act="close-modal">Close</button></div></div></div>
<div class="modal-scrim" id="rdModalPreview"><div class="modal"><div class="modal-head"><div><div class="modal-title" id="rdPreviewTitle">Design — variable-data preview</div><div class="card-sub">Live render with a sample student · <span class="chip info">W-18 Variable preview</span></div></div></div><div class="modal-body" id="rdPreviewBody"></div><div class="modal-foot"><button class="btn btn-outline" data-act="close-modal">Close</button></div></div></div>
<div id="rdBulkPrintArea"><div class="rd-bulk-head" id="rdBulkHead"></div><div id="rdBulkSheets"></div></div>
<div class="toast"></div>`; }
function mount(host, opts){
  opts = opts || {};
  injectCss();
  if (host._edumdsU) host._edumdsU();
  host.innerHTML = buildDom();
  host.classList.toggle('edumds-nochrome', !opts.chrome);
  RD_root = host;
  var role = opts.role || 'designer';
  RD_state.role = RD_ROLES.some(function(r){ return r.id===role; }) ? role : 'designer';
  RD_state.tab = RD_role().screens[0];
  RD_state.projectId = RD_projects[0].id;
/* ---------- Event delegation ---------- */
RD_root.addEventListener('keydown', function(e){ if (e.key==='Escape') RD_drillClose(); });
RD_root.addEventListener('click', function(e){
  var el = e.target.closest('[data-act]');
  if (!el) return;
  var act = el.getAttribute('data-act'), id = el.getAttribute('data-id');
  if (act==='toggle-theme'){ W_toggleTheme(); return; }
  if (act==='toggle-rail'){ W_toggleRail(); return; }
  if (act==='toggle-nav'){ W_toggleNav(); return; }
  if (act==='close-modal'){ W_closeModal(); return; }
  if (act==='rd-sch'){ var sid=id; var arr=RD_state.printSchools||[]; var i=arr.indexOf(sid); if(i>=0) arr.splice(i,1); else arr.push(sid); RD_state.printSchools=arr; RD_render(); return; }
  if (act==='rd-sch-all'){ RD_state.printSchools = RD_SCHOOLS.map(function(x){return x.id;}); RD_render(); return; }
  if (act==='rd-sch-none'){ RD_state.printSchools = []; RD_render(); return; }
  if (act==='rd-bulk'){ RD_printGang(RD_state.printSchools||[]); return; }
  if (act==='rd-print-sch'){ RD_printGang([id]); return; }
  if (act==='rd-role'){ var rr=el.getAttribute('data-role'); if(rr && rr!==RD_state.role){ RD_state.role=rr; RD_state.tab=RD_role().screens[0]; RD_render(); } return; }
  if (act==='rd-flow-prev'||act==='rd-flow-next'||act==='rd-flow-stage'){ var ft=el.getAttribute('data-tab'); if(ft){ RD_state.tab=ft; RD_render(); } return; }
  if (act==='rd-ref-toggle'){ var rt=el.getAttribute('data-tab'); RD_state.refExpand = (RD_state.refExpand===rt?'':rt); RD_render(); return; }
  if (act==='rd-nav'){ RD_state.tab = el.getAttribute('data-tab'); RD_render(); return; }
  if (act==='rd-drill'){ var dt=el.getAttribute('data-type'); if(dt) RD_drill(dt, id); return; }
  if (act==='rd-drawer-close'){ RD_drillClose(); return; }
  if (act==='rd-pick-project'){ RD_state.projectId=id; RD_drillClose(); RD_render(); return; }
  if (act==='rd-create'){ RD_openCreate(); return; }
  if (act==='create-save'){ RD_createSave(); return; }
  if (act==='rd-publish'){ RD_publish(id); return; }
  if (act==='rd-newrev'){ RD_newRev(id); return; }
  if (act==='rd-use'){ RD_openUse(id); return; }
  if (act==='use-confirm'){ RD_useConfirm(); return; }
  if (act==='rd-addrule'){ RD_addRule(id); return; }
  if (act==='rd-rule-save'){ RD_ruleSave(id); return; }
  if (act==='rd-lock'){ RD_lock(id); return; }
  if (act==='rd-auto-open'){ W_toast('Opened in inbuilt designer (vue-fabric-editor) as editable draft'); return; }
  if (act==='rd-auto'){ RD_openAuto(); return; }
  if (act==='rd-toggle-detail'){ RD_toggleDetail(id); return; }
  if (act==='rd-rule-apply'){ RD_ruleApply(id); return; }
  if (act==='rd-genproof'){ RD_genProof(id); return; }
  if (act==='rd-lock'){ RD_lock(id); return; }
  if (act==='rd-reprint'){ RD_reprint(id); return; }
  if (act==='rd-goto-print'){ RD_gotoPrint(id); return; }
  if (act==='rd-goto-compat'){ RD_gotoCompat(); return; }
  if (act==='rd-design'){ RD_openDesign(id); return; }
  if (act==='rd-preview'){ RD_openPreview(id); return; }
  if (act==='rd-fav'){ RD_toggleFav(id); return; }
  if (act==='rd-assign-remaining'){ RD_assignRemaining(); return; }
  if (act==='rd-fix-conflict'){ W_toast('Open rule editor — adjust or exclude, then re-check (VAL-E06)'); return; }
  if (act==='rd-exclude'){ W_toast('Exclude students with a reason recorded (A-22)'); return; }
  if (act==='rd-job-toggle'){ var jk=el.getAttribute('data-k'); if(jk && RD_job){ RD_job[jk] = !RD_job[jk]; } RD_render(); return; }
  if (act==='rd-job-pay'){ if(RD_job){ if(RD_job.payment==='received'){ RD_job.payment='pending'; RD_job.credit=false; } else if(RD_job.payment==='pending'){ RD_job.payment='pending'; RD_job.credit=true; } else { RD_job.payment='received'; } } RD_render(); return; }
  if (act==='rd-step-goto'){ RD_state.printStep = (+id)||1; if(RD_state.sheet) RD_state.sheet.printPage = 1; RD_render(); return; }
  if (act==='rd-ps-auto'){ var s=RD_state.sheet; if(s){
    s.marginL=0; s.marginR=0; s.marginT=0; s.marginB=0; s.hSpacing=0; s.vSpacing=0; s.printPage=1; }
    W_toast('Auto — margins 0,0 + spacing 0 → max templates per sheet'); RD_render(); return; }
  if (act==='rd-mode'){ RD_state.printMode = id; RD_render(); return; }
  if (act==='rd-prod'){ if(RD_state.sheet){ RD_state.sheet.product = id; } RD_render(); return; }
  if (act==='rd-card-size'){ if(RD_state.sheet){ RD_state.sheet.cardSize = id; } RD_render(); return; }
  /* correction: TYPE selector — single side / duplex (front+back). gang locks to selected type */
  if (act==='rd-type'){ if(RD_state.sheet){ var tv=el.getAttribute('data-v'); RD_state.sheet.type = tv; RD_state.sheet.duplex = (tv==='duplex'); RD_state.sheet.printPage=1; } RD_render(); return; }
  /* gallery sub-step (Step 1.2-1.5) — store g_<k>, map special keys */
  if (act==='rd-gallery'){ if(RD_state.sheet){ var gk=el.getAttribute('data-k'), gv=el.getAttribute('data-v');
    RD_state.sheet['g_'+gk] = gv;
    if(gk==='type'){ RD_state.sheet.type = gv; RD_state.sheet.duplex = (gv==='duplex'); }
    if(gk==='size'){ RD_state.sheet.cardSize = gv; }
    RD_state.sheet.printPage=1;
  } RD_render(); return; }
  if (act==='rd-sheet-size'){ if(RD_state.sheet){ RD_state.sheet.sheet = id; } RD_render(); return; }
  if (act==='rd-sheet-up'){ if(!RD_state.sheet){ RD_state.sheet={up:10,duplex:false,header:false,cover:false,group:false}; } RD_state.sheet.up = +id; RD_render(); return; }
  if (act==='rd-sheet-toggle'){ if(!RD_state.sheet){ RD_state.sheet={up:10,duplex:false,header:false,cover:false,group:false}; } var k=el.getAttribute('data-k'); if(k){ RD_state.sheet[k] = !RD_state.sheet[k]; } RD_render(); return; }
  if (act==='rd-align-center'){ if(RD_state.sheet){ RD_state.sheet.alignCenter = !RD_state.sheet.alignCenter; } RD_render(); return; }
  if (act==='rd-ps-page'){ if(RD_state.sheet){ var pv = +el.getAttribute('data-v')||0; RD_state.sheet.printPage = Math.max(1, (RD_state.sheet.printPage||1) + pv); } RD_render(); return; }
  if (act==='rd-ps-apply'){ /* custom paper size Apply — customW/H abhi se impose hote hain */
    if(RD_state.sheet){ var box=document.querySelector('[data-ps-key="customW"]'), boxH=document.querySelector('[data-ps-key="customH"]');
      if(box && box.value!=='' ) RD_state.sheet.customW = parseFloat(box.value); if(boxH && boxH.value!=='') RD_state.sheet.customH = parseFloat(boxH.value);
      RD_state.sheet.printPage = 1; }
    W_toast('Custom paper size applied'); RD_render(); return; }
  if (act==='rd-ps-save'){ /* custom paper size Save — dropdown mein add + select */
    if(RD_state.sheet){ var box=document.querySelector('[data-ps-key="customW"]'), boxH=document.querySelector('[data-ps-key="customH"]');
      var w=box && box.value!=='' ? parseFloat(box.value) : RD_state.sheet.customW;
      var h=boxH && boxH.value!=='' ? parseFloat(boxH.value) : RD_state.sheet.customH;
      if(w>0 && h>0){ var sid='custom-'+w+'x'+h;
        if(!RD_SHEETS.filter(function(x){return x.id===sid;})[0]){ RD_SHEETS.push({ id:sid, name:'Custom '+w+'×'+h, w:w, h:h, note:'saved custom size' }); }
        RD_state.sheet.sheet=sid; RD_state.sheet.custom=true; RD_state.sheet.customW=w; RD_state.sheet.customH=h; RD_state.sheet.printPage=1;
        W_toast('Custom size '+w+'×'+h+' saved to dropdown'); }
      else W_toast('Custom W/H set karo (positive numbers)'); }
    RD_render(); return; }
  if (act==='rd-pdf-flatten'){ RD_pdfFlatten(); return; }
  if (act==='rd-pdf-editable'){ RD_pdfEditable(); return; }
  if (act==='rd-ps-save-setting'){ RD_saveSetting(); return; }
  if (act==='rd-release'){ RD_release(); return; }
  if (act==='rd-change-decide'){ RD_changeDecide(id, el.getAttribute('data-v')); return; }
  if (act==='rd-raise-change'){ RD_raiseChange(id); return; }
  if (act==='rd-ticket-raise'){ W_toast('Ticket raised — enters Triage, SLA timer started'); return; }
});
RD_root.addEventListener('change', function(e){
  var m = e.target.closest('[data-rd-map]');
  if (m){ var parts = m.getAttribute('data-rd-map').split(':'); RD_mapOverride(parts[0], m.getAttribute('data-field'), m.value); return; }
  var el = e.target.closest('[data-rd]');
  if (!el) return;
  var k = el.getAttribute('data-rd');
  if (k==='projectId'){ RD_state.projectId = el.value; RD_render(); }
  if (k==='compatFilter'){ RD_state.compatFilter = el.value; RD_render(); }
  if (k==='auto-project'){ RD_state.projectId = el.value; RD_openAuto(); }
  if (k==='g-cat'){ RD_state.gallery.cat = el.value; RD_render(); }
  if (k==='g-orient'){ RD_state.gallery.orient = el.value; RD_render(); }
  if (k==='g-size'){ RD_state.gallery.size = el.value; RD_render(); }
  if (k==='g-fav'){ RD_state.gallery.fav = el.checked; RD_render(); }
  if (k==='g-sample'){ RD_state.sampleMode = el.checked; RD_render(); }
});
RD_root.addEventListener('input', function(e){
  var el = e.target.closest('[data-rd="g-q"]');
  if (el){ RD_state.gallery.q = el.value; RD_render(); }
});
/* Page Setup live-binding: koi bhi number/text/select field badlo -> turant re-render */
RD_root.addEventListener('change', function(e){
  var el = e.target.closest('[data-ps-key]');
  if (!el || !RD_state.sheet) return;
  var key = el.getAttribute('data-ps-key'), v = el.value;
  if (el.type === 'number'){ var n = parseFloat(v); RD_state.sheet[key] = isFinite(n) ? n : 0; }
  else { RD_state.sheet[key] = v; }
  /* product change -> seed gallery sub-step defaults so gang locks to a size + type */
  if(key==='product'){
    var gp = RD_prodById(v);
    (gp.gallery || []).forEach(function(g){ if(RD_state.sheet['g_'+g.k]==null && g.opts && g.opts.length){ RD_state.sheet['g_'+g.k] = g.opts[0][0];
      if(g.k==='type'){ RD_state.sheet.type = g.opts[0][0]; RD_state.sheet.duplex = (g.opts[0][0]==='duplex'); }
      if(g.k==='size'){ RD_state.sheet.cardSize = g.opts[0][0]; }
    } });
    RD_applySaved(v); /* PM saved print setting auto-load — page size/alignment/margins/cut marks */
  }
  RD_state.sheet.printPage = 1;
  RD_render();
});
/* Step 1 gallery sub-step selects (data-gallery) */
RD_root.addEventListener('change', function(e){
  var el = e.target.closest('[data-gallery]');
  if (!el || !RD_state.sheet) return;
  var gk = el.getAttribute('data-gallery'), gv = el.value;
  RD_state.sheet['g_' + gk] = gv;
  if(gk==='type'){ RD_state.sheet.type = gv; RD_state.sheet.duplex = (gv==='duplex'); }
  if(gk==='size'){ RD_state.sheet.cardSize = gv; }
  RD_state.sheet.printPage = 1;
  RD_render();
});
  RD_render();
  host._edumdsU = function(){ RD_root = null; };
  return { unmount: host._edumdsU };
}
return { mount: mount, css: CSS };
})();
