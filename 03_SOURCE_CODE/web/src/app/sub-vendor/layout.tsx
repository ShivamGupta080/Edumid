/** Sub Vendor Console v2 layout — simple wrapper.
 *
 * SvV2Shell is self-contained (sidebar, topbar, theme, scope chip, drawer,
 * action engine). No outer shell needed here — that would stack two shells.
 *
 * The v2 shell stylesheet MUST be imported here (layout, not page) so the
 * .sv2 tokens, aurora/glass surfaces, nav + animation keyframes actually
 * apply. Before this import the console rendered with only generic layout.css
 * (no .sv2 scope, no hmRise/hmFlow/hmSpring — animations dead).
 */
import '@/styles/subvendor_v2_shell.css';

export default function SVLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
