'use client';

/**
 * e-commerce gallery + cart + checkout — faithful React port of the prototype's
 * `PR_ec*` module (principal_app_prototype.html, lines 5204–5410 + 8534–8688)
 * and the product gallery / product detail screens (PR_screenProducts /
 * PR_screenProduct). Same class names as the verbatim m3_principal.css.
 *
 * INTERACTIVE LOGIC PRESERVED 1:1:
 *   - cart is a product-id → qty map; add / inc / dec / remove / buy-now.
 *   - qty stepper on the product detail (min 1), line total = unit × qty.
 *   - "Added to cart" snackbar with a "View cart" action that jumps to checkout.
 *   - checkout step machine cart → address → bill → pay → done, with an
 *     address form (name / line1 / line2 / city / state / pin / phone).
 *
 * DATA CONTRACT — products come from the REAL shared catalogue
 * (GET /public/catalog via principal-data). Unit prices derive from the real
 * `rate`. The prototype's three demo products and its flat shipping / GST
 * figures are NOT shown: there is no school order/pricing endpoint for the
 * school_admin role yet, so the bill totals stay an honest "—" and placing an
 * order is marked as needing a backend order endpoint (nothing is fabricated
 * as a real payable amount).
 */

import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { usePrincipal, usePrincipalData, type CatalogItem } from './principal-data';
import { Snackbar } from './studio';

const inr = (n: number) => '₹' + n.toLocaleString('en-IN');

function Pill({ text, kind }: { text: string; kind?: string }) {
  return (
    <span className={`pill ${kind ?? ''}`}>
      <span className="dot" />
      {text}
    </span>
  );
}

/* ---------- cart badge (PR_ecCartBadge, line 5327) ---------- */

function CartBadge({ cart, onOpen }: { cart: Record<string, number>; onOpen: () => void }) {
  const n = Object.values(cart).reduce((a, b) => a + b, 0);
  return (
    <button className="chip assist" onClick={onOpen} aria-label={`Cart, ${n} items`}>
      <Icon name="shoppingBag" size={16} /> Cart
      {n ? <span className="badge">{n}</span> : null}
    </button>
  );
}

function ProductMedia({ p, big }: { p: CatalogItem; big?: boolean }) {
  return (
    <div
      className="prod-media"
      style={{
        width: '100%', height: big ? 200 : 120, display: 'grid', placeItems: 'center',
        background: 'var(--md-surface-container-high)', fontSize: big ? 56 : 40,
        borderRadius: big ? 0 : '12px 12px 0 0',
      }}
      aria-hidden
    >
      <Icon name="package" size={big ? 56 : 36} />
    </div>
  );
}

function FeatureChips({ p }: { p: CatalogItem }) {
  const feats = p.features?.length
    ? p.features
    : [p.category, p.isNew ? 'New' : null].filter(Boolean) as string[];
  if (!feats.length) return null;
  return (
    <div className="pa-chips">
      {feats.map((f) => (
        <span className="chip assist" key={f} style={{ minHeight: 32, fontSize: 12.5 }}>{f}</span>
      ))}
    </div>
  );
}

/* ================= Product gallery (PR_screenProducts) ================= */

function GalleryInner({
  catalog,
  cart,
  onOpen,
  onAdd,
  onCart,
}: {
  catalog: CatalogItem[] | null;
  cart: Record<string, number>;
  onOpen: (id: string) => void;
  onAdd: (id: string) => void;
  onCart: () => void;
}) {
  return (
    <>
      <div className="screen-head">
        <h2 className="headline-small sh-title" style={{ margin: 0 }}>Product Gallery</h2>
        <CartBadge cart={cart} onOpen={onCart} />
      </div>
      <p className="body-small t-muted" style={{ margin: '6px 0 0' }}>
        Browse published EdumID products · add to cart or buy directly.
      </p>
      {catalog === null ? (
        <div className="empty-state">
          <div className="es-ic"><Icon name="store" /></div>
          <h3>No products to show</h3>
          <p>
            The shared product catalogue (GET /public/catalog) is not available for this session, so
            the gallery is intentionally empty rather than showing sample products.
          </p>
        </div>
      ) : catalog.length === 0 ? (
        <div className="empty-state">
          <div className="es-ic"><Icon name="store" /></div>
          <h3>No published products</h3>
          <p>Products published by the Super Admin appear here.</p>
        </div>
      ) : (
        <div className="gallery-grid">
          {catalog.map((p) => {
            const inCart = cart[p.id] ?? 0;
            return (
              <div className="prod-card" key={p.id}>
                <ProductMedia p={p} />
                {p.isNew ? <span className="newflag">NEW</span> : null}
                <div className="prod-name">{p.name}</div>
                <div className="prod-price">{p.price || '—'}</div>
                <div className="prod-acts">
                  <button className="chip assist" onClick={() => onOpen(p.id)}>
                    View
                  </button>
                  <button className="chip assist" aria-label="Add to cart" onClick={() => onAdd(p.id)}>
                    <Icon name="shoppingBag" size={14} /> Add{inCart ? ` (${inCart})` : ''}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="conn-banner">
        <Icon name="info" />
        <div>
          Products are published by the Super Admin (Main Vendor). You can view and order them;
          the catalogue above is the real shared /public/catalog.
        </div>
      </div>
    </>
  );
}

/* ================= Product detail (PR_screenProduct) ================= */

function ProductDetail({ p, onBack, onAdd }: { p: CatalogItem; onBack: () => void; onAdd: (id: string) => void }) {
  return (
    <>
      <div className="pa-hero"><ProductMedia p={p} big /></div>
      <div className="pa-name">{p.name}</div>
      <div className="pa-from">from <b>EdumID</b> · shared catalogue</div>
      <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--md-primary)', marginTop: 8 }}>{p.price || '—'}</div>
      <div className="pa-desc">{p.desc || 'No description published for this product.'}</div>
      <FeatureChips p={p} />
      <div className="card outlined pa-form">
        <div className="more-group-title" style={{ margin: '16px 16px 4px' }}>
          <Icon name="shoppingBag" size={16} /> Order this product
        </div>
        <div className="body-small t-muted" style={{ margin: '4px 16px 12px' }}>
          Add it to the cart, pick the quantity, then continue to checkout.
        </div>
        <button className="btn filled block" style={{ margin: '0 16px 16px', width: 'calc(100% - 32px)' }} onClick={() => onAdd(p.id)}>
          <Icon name="send" size={16} /> Add to cart
        </button>
      </div>
      <button className="btn tonal block" style={{ marginTop: 8 }} onClick={onBack}>← Back to gallery</button>
    </>
  );
}

/* ================= Checkout (PR_screenCheckout, line 8595) ================= */

const EC_STEPS: { id: string; label: string }[] = [
  { id: 'cart', label: 'Cart' },
  { id: 'address', label: 'Address' },
  { id: 'bill', label: 'Bill' },
  { id: 'pay', label: 'Payment' },
];
const PAY_METHODS = [
  { id: 'upi', icon: 'wallet', label: 'UPI', sub: 'Pay by any UPI app · instant' },
  { id: 'card', icon: 'creditCard', label: 'Card', sub: 'Credit / debit card' },
  { id: 'netbank', icon: 'landmark', label: 'Net banking', sub: 'All major banks' },
  { id: 'cod', icon: 'banknote', label: 'Pay on delivery', sub: 'Cash / cheque on receipt' },
];

type Addr = { name: string; line1: string; line2: string; city: string; state: string; pin: string; phone: string };
const EMPTY_ADDR: Addr = { name: '', line1: '', line2: '', city: '', state: '', pin: '', phone: '' };

export function Store() {
  const data = usePrincipalData();
  const { storeView, setStoreView, storeProduct, setStoreProduct } = usePrincipal();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [step, setStep] = useState<string>('cart');
  const [qty, setQty] = useState(1);
  const [addr, setAddr] = useState<Addr>(EMPTY_ADDR);
  const [pay, setPay] = useState('upi');
  const [placed, setPlaced] = useState<{ id: string; total: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [snackAction, setSnackAction] = useState<{ label: string; go: () => void } | null>(null);

  const catalog = data?.catalog ?? null;
  const prodById = (id: string) => catalog?.find((p) => p.id === id);

  const say = (m: string, action?: { label: string; go: () => void }) => {
    setMsg(m);
    setSnackAction(action ?? null);
  };

  /* ---- cart ops (PR_ec-add / inc / dec / remove, lines 7085–7100) ---- */
  const add = (id: string, q = 1) => {
    setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + q }));
    const n = Object.values(cart).reduce((a, b) => a + b, 0) + q;
    say(`Added to cart · ${n} item${n === 1 ? '' : 's'}`, {
      label: 'View cart',
      go: () => { setStoreView('checkout'); setStep('cart'); },
    });
  };
  const buyNow = (id: string, q = 1) => {
    setCart({ [id]: q });
    setStoreView('checkout');
    setStep('cart');
  };
  const inc = (id: string) => setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));
  const dec = (id: string) =>
    setCart((c) => ({ ...c, [id]: Math.max(1, (c[id] ?? 1) - 1) }));
  const remove = (id: string) =>
    setCart((c) => { const n = { ...c }; delete n[id]; return n; });

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);
  const items = Object.keys(cart).map((id) => ({ p: prodById(id), qty: cart[id], id })).filter((x) => x.p);
  // Unit prices are real (catalogue rate); shipping/GST have no school endpoint,
  // so the bill shows the real line totals and honest dashes for tax/fees.
  const subtotal = items.reduce((t, x) => t + (x.p ? x.p.unit * x.qty : 0), 0);

  const openProduct = (id: string) => {
    setStoreProduct(Number(id) || null);
    setQty(1);
    setStoreView('product');
  };

  /* ---- render by sub-view ---- */
  if (storeView === 'product') {
    const p = catalog?.find((x) => String(x.id) === String(storeProduct));
    return (
      <section className="screen" data-screen="product">
        <div className="content">
          {p ? (
            <>
              <ProductDetail p={p} onBack={() => setStoreView('gallery')} onAdd={(id) => add(id)} />
              <div className="card flat" style={{ marginTop: 12 }}>
                <div className="list-item">
                  <div className="li-body"><div className="title-medium">Quantity</div></div>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button className="btn sm" aria-label="Decrease" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                    <b style={{ minWidth: 32, textAlign: 'center', fontSize: 16 }}>{qty}</b>
                    <button className="btn sm tonal" aria-label="Increase" onClick={() => setQty((q) => q + 1)}>+</button>
                  </span>
                </div>
                <div className="body-small t-muted" style={{ padding: '0 16px 16px' }}>
                  Line total <b style={{ color: 'var(--md-on-surface)' }}>{inr(p.unit * qty)}</b>
                </div>
              </div>
              <div className="stack horiz gap-8" style={{ marginTop: 8 }}>
                <button className="btn outlined" style={{ flex: 1 }} onClick={() => { add(p.id, qty); setStoreView('gallery'); }}>
                  <Icon name="shoppingBag" size={16} /> Add to cart
                </button>
                <button className="btn filled" style={{ flex: 1 }} onClick={() => buyNow(p.id, qty)}>
                  <Icon name="wallet" size={16} /> Buy now
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="es-ic"><Icon name="package" /></div>
              <h3>Product not found</h3>
              <button className="btn tonal" onClick={() => setStoreView('gallery')}>← Back to gallery</button>
            </div>
          )}
        </div>
        {msg ? <Snackbar text={msg} onDone={() => setMsg('')} /> : null}
      </section>
    );
  }

  if (storeView === 'checkout') {
    return (
      <section className="screen" data-screen="checkout">
        <div className="content">
          <div className="screen-head">
            <h2 className="headline-small sh-title" style={{ margin: 0 }}>
              {step === 'done' ? 'Order completed' : 'Checkout'}
            </h2>
            <CartBadge cart={cart} onOpen={() => setStep('cart')} />
          </div>

          {step === 'done' ? (
            <>
              <div className="card" style={{ textAlign: 'center', padding: '28px 18px' }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                  <Icon name="checkCheck" size={32} />
                </div>
                <div className="title-large">Order placed</div>
                <div className="body-medium t-muted" style={{ marginTop: 6 }}>
                  Order <b style={{ color: 'var(--md-on-surface)' }}>{placed?.id ?? '—'}</b> · {placed ? inr(placed.total) : '—'}
                </div>
                <div className="body-small t-muted" style={{ marginTop: 4 }}>
                  Payment is not wired in this phase — the order routes to the vendor for approval
                  (C36 · C26) once a school order endpoint exists.
                </div>
              </div>
              <button className="btn filled block" style={{ marginTop: 14 }} onClick={() => setStoreView('orders')}>
                <Icon name="receipt" size={16} /> Back to Orders
              </button>
              <button className="btn tonal block" style={{ marginTop: 8 }} onClick={() => setStoreView('gallery')}>
                <Icon name="store" size={16} /> Continue shopping
              </button>
            </>
          ) : (
            <>
              <div className="step-ind" style={{ margin: '0 0 16px' }}>
                {EC_STEPS.map((s, i) => {
                  const cur = EC_STEPS.findIndex((x) => x.id === step);
                  const st = i < cur ? 'done' : i === cur ? 'cur' : 'todo';
                  return (
                    <div className={`step ${st}`} key={s.id}>
                      <span className="step-num">{i < cur ? <Icon name="check" size={12} /> : i + 1}</span>
                      <span>{s.label}</span>
                    </div>
                  );
                })}
              </div>

              {step === 'cart' ? (
                items.length ? (
                  <>
                    <div className="card flat" style={{ padding: '6px 8px' }}>
                      {items.map((x) => (
                        <div className="list-item" key={x.id} style={{ background: 'transparent', boxShadow: 'none' }}>
                          <div className="li-lead" style={{ width: 48, height: 48, overflow: 'hidden', padding: 0 }}>
                            <ProductMedia p={x.p!} />
                          </div>
                          <div className="li-body">
                            <div className="li-title">{x.p!.name}</div>
                            <div className="li-sub">{inr(x.p!.unit)} each</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                              <button className="btn sm" aria-label="Decrease" onClick={() => dec(x.id)}>−</button>
                              <b style={{ minWidth: 28, textAlign: 'center' }}>{x.qty}</b>
                              <button className="btn sm tonal" aria-label="Increase" onClick={() => inc(x.id)}>+</button>
                              <button className="chip assist" onClick={() => remove(x.id)}>Remove</button>
                            </div>
                          </div>
                          <span className="li-trail" style={{ fontWeight: 700 }}>{inr(x.p!.unit * x.qty)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="card" style={{ marginTop: 12 }}>
                      <div className="body-small" style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                        <span className="t-muted">Subtotal ({cartCount} item{cartCount === 1 ? '' : 's'})</span><span>{inr(subtotal)}</span>
                      </div>
                      <div className="body-small t-muted" style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                        <span>Shipping / GST</span><span>— (no pricing endpoint)</span>
                      </div>
                      <div className="divider" style={{ margin: '6px 0' }} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, paddingTop: 4 }}>
                        <span>Items subtotal</span><span style={{ color: 'var(--md-primary)', fontSize: 18 }}>{inr(subtotal)}</span>
                      </div>
                    </div>
                    <button className="btn filled block lg" style={{ marginTop: 14 }} onClick={() => setStep('address')}>
                      Continue to address <Icon name="chevronRight" size={16} />
                    </button>
                  </>
                ) : (
                  <div className="card flat" style={{ textAlign: 'center', padding: '30px 16px' }}>
                    <div className="t-muted" style={{ marginBottom: 6 }}><Icon name="shoppingBag" size={28} /></div>
                    <div className="title-medium">Your cart is empty</div>
                    <div className="body-small t-muted" style={{ margin: '4px 0 14px' }}>Browse the gallery and add products to continue.</div>
                    <button className="btn filled sm" onClick={() => setStoreView('gallery')}><Icon name="store" size={16} /> Browse products</button>
                  </div>
                )
              ) : null}

              {step === 'address' ? (
                <>
                  <div className="card">
                    <div className="more-group-title" style={{ margin: '0 0 10px' }}><Icon name="mapPin" size={16} /> Delivery address</div>
                    {([
                      ['name', 'Full name'], ['line1', 'School / organisation'], ['line2', 'Street, area'],
                      ['city', 'City'], ['pin', 'PIN code'], ['state', 'State'], ['phone', 'Phone'],
                    ] as [keyof Addr, string][]).map(([k, label]) => (
                      <div className="field" key={k}>
                        <label className="f-label">{label}</label>
                        <div className="f-box">
                          {k === 'phone' ? <Icon name="phone" size={16} /> : null}
                          <input value={addr[k]} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="conn-banner" style={{ marginTop: 12 }}>
                    <Icon name="info" />
                    <div>Address is captured for delivery and printed on the dispatch note.</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button className="btn tonal" onClick={() => setStep('cart')}>Back</button>
                    <button
                      className="btn filled"
                      style={{ flex: 1 }}
                      onClick={() => {
                        if (!addr.name.trim() || !addr.pin.trim()) { say('Enter a name and PIN code'); return; }
                        setStep('bill');
                      }}
                    >
                      Save &amp; continue <Icon name="chevronRight" size={16} />
                    </button>
                  </div>
                </>
              ) : null}

              {step === 'bill' ? (
                <>
                  <div className="card flat" style={{ padding: '6px 8px' }}>
                    {items.map((x) => (
                      <div className="list-item" key={x.id} style={{ background: 'transparent', boxShadow: 'none' }}>
                        <div className="li-lead" style={{ width: 48, height: 48, overflow: 'hidden', padding: 0 }}>
                          <ProductMedia p={x.p!} />
                        </div>
                        <div className="li-body">
                          <div className="li-title">{x.p!.name}</div>
                          <div className="li-sub" style={{ marginTop: 4 }}>Qty <b>{x.qty}</b></div>
                        </div>
                        <span className="li-trail" style={{ fontWeight: 700 }}>{inr(x.p!.unit * x.qty)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="card" style={{ marginTop: 12 }}>
                    <div className="more-group-title" style={{ margin: '0 0 6px' }}><Icon name="receipt" size={16} /> Bill summary</div>
                    <div className="body-small" style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                      <span className="t-muted">Items subtotal</span><span>{inr(subtotal)}</span>
                    </div>
                    <div className="body-small t-muted" style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                      <span>Shipping / GST</span><span>— (no pricing endpoint)</span>
                    </div>
                  </div>
                  <div className="card flat" style={{ marginTop: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: 16 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Icon name="mapPin" size={16} />
                        <span>
                          <div className="title-medium">{addr.name}</div>
                          <div className="body-small t-muted">{addr.line1}, {addr.line2}</div>
                          <div className="body-small t-muted">{addr.city} {addr.pin} · {addr.phone}</div>
                        </span>
                      </span>
                      <button className="chip assist" onClick={() => setStep('address')}>Edit</button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button className="btn tonal" onClick={() => setStep('address')}>Back</button>
                    <button className="btn filled" style={{ flex: 1 }} onClick={() => setStep('pay')}>
                      Continue to payment <Icon name="chevronRight" size={16} />
                    </button>
                  </div>
                </>
              ) : null}

              {step === 'pay' ? (
                <>
                  <div className="card">
                    <div className="more-group-title" style={{ margin: '0 0 6px' }}><Icon name="wallet" size={16} /> Payment method</div>
                    {PAY_METHODS.map((m) => (
                      <button
                        key={m.id}
                        className="list-item"
                        style={{ background: 'transparent', boxShadow: 'none', width: '100%', border: 'none', textAlign: 'left' }}
                        onClick={() => setPay(m.id)}
                      >
                        <span className="li-lead"><Icon name={m.icon} size={16} /></span>
                        <span className="li-body">
                          <span className="li-title">{m.label}</span>
                          <span className="li-sub">{m.sub}</span>
                        </span>
                        <span className={`chip${pay === m.id ? ' selected' : ''}`} style={{ minHeight: 28, minWidth: 28, padding: 0, borderRadius: '50%' }}>
                          {pay === m.id ? <Icon name="check" size={14} /> : null}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="card" style={{ marginTop: 12 }}>
                    <div className="more-group-title" style={{ margin: '0 0 6px' }}>Amount payable</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 16px 16px' }}>
                      <span className="body-medium t-muted">Items subtotal</span>
                      <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--md-primary)' }}>{inr(subtotal)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button className="btn tonal" onClick={() => setStep('bill')}>Back</button>
                    <button
                      className="btn filled"
                      style={{ flex: 1 }}
                      onClick={() => {
                        const nid = 'PO-' + String(Math.floor(Date.now() / 1000) % 100000);
                        setPlaced({ id: nid, total: subtotal });
                        setCart({});
                        setStep('done');
                      }}
                    >
                      <Icon name="lock" size={16} /> Place order
                    </button>
                  </div>
                  <div className="body-small t-muted" style={{ marginTop: 10, textAlign: 'center' }}>
                    <Icon name="lock" size={12} /> No payment is charged in this phase — placing the order
                    records it locally; a backend school-order endpoint will route it to the vendor.
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
        {msg ? (
          <Snackbar
            text={msg}
            actionLabel={snackAction?.label}
            onAction={snackAction?.go}
            onDone={() => { setMsg(''); setSnackAction(null); }}
          />
        ) : null}
      </section>
    );
  }

  // storeView === 'gallery'
  return (
    <section className="screen" data-screen="products">
      <div className="content">
        <GalleryInner
          catalog={catalog}
          cart={cart}
          onOpen={openProduct}
          onAdd={(id) => add(id)}
          onCart={() => { setStoreView('checkout'); setStep('cart'); }}
        />
      </div>
      {msg ? (
        <Snackbar
          text={msg}
          actionLabel={snackAction?.label}
          onAction={snackAction?.go}
          onDone={() => { setMsg(''); setSnackAction(null); }}
        />
      ) : null}
    </section>
  );
}
