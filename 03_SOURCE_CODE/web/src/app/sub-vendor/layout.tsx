/** Sub Vendor Console v2 layout — simple wrapper.
 *
 * SvV2Shell is self-contained (sidebar, topbar, theme, scope chip, drawer,
 * action engine). No outer shell needed here — that would stack two shells.
 */
export default function SVLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
