import 'package:flutter/material.dart';

import '../api.dart';
import '../login_screen.dart';
import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';

/// Shared building blocks for the Principal screens: async-state wrappers,
/// banners, kv tables, progress bars, segmented tabs and status pills.

/// Honest blocked-state dialog (P-113 pattern): a control whose backend/business
/// rule is genuinely unresolved shows a clear reason — never a fake success,
/// never a silently-dead button (§13, §19).
Future<void> showBlockedDialog(BuildContext context, String title, String reason) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(reason),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Got it')),
      ],
    ),
  );
}

/// Real change-password dialog (POST /auth/change-password, C61/§13.5).
/// Replaces the P-113 honest-block now that the endpoint exists: verifies the
/// current password server-side, enforces the §10.1 policy, and revokes all
/// sessions (the caller must sign the user out — this pops with `true`).
class ChangePasswordDialog extends StatefulWidget {
  const ChangePasswordDialog({super.key, required this.api});
  final Api api;

  @override
  State<ChangePasswordDialog> createState() => _ChangePasswordDialogState();
}

class _ChangePasswordDialogState extends State<ChangePasswordDialog> {
  final _current = TextEditingController();
  final _new = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    if (_busy) return;
    if (_new.text.length < 10) {
      setState(() => _error = 'New password must be at least 10 characters.');
      return;
    }
    if (_new.text != _confirm.text) {
      setState(() => _error = 'New passwords do not match.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final err = await widget.api.changePassword(_current.text, _new.text);
      if (!mounted) return;
      if (err == null) {
        // Session revoked server-side (C61). Clear local tokens and return to login.
        await widget.api.logout();
        if (!mounted) return;
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => LoginScreen(api: widget.api)),
          (route) => false,
        );
      } else {
        setState(() => _error = err);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: const Text('Change password'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _current,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Current password'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _new,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'New password'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _confirm,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Confirm new password'),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(_error!, style: TextStyle(color: cs.error)),
            ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.pop(context, false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Change'),
        ),
      ],
    );
  }
}

/// Self-service edit of the user's own display name (P-171, PATCH /auth/profile).
/// Pops `true` on success so the caller refreshes the displayed name.
class EditProfileDialog extends StatefulWidget {
  const EditProfileDialog({super.key, required this.api, this.initialName = ''});
  final Api api;
  final String initialName;

  @override
  State<EditProfileDialog> createState() => _EditProfileDialogState();
}

class _EditProfileDialogState extends State<EditProfileDialog> {
  late final TextEditingController _name;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _name = TextEditingController(text: widget.initialName);
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Name cannot be empty.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final err = await widget.api.updateProfile(name);
      if (!mounted) return;
      if (err == null) {
        Navigator.pop(context, true);
      } else {
        setState(() => _error = err);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: const Text('Edit profile'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _name,
            decoration: const InputDecoration(
              labelText: 'Display name',
              helperText: 'Your name as shown across the app',
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(_error!, style: TextStyle(color: cs.error)),
            ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.pop(context, false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: _busy
              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Save'),
        ),
      ],
    );
  }
}

/// Loading skeleton rows (used while a school collection loads).
class PrSkeletonList extends StatelessWidget {
  const PrSkeletonList({super.key, this.rows = 5});
  final int rows;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      children: [
        for (var i = 0; i < rows; i++)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(
              children: [
                CircleAvatar(radius: 24, backgroundColor: cs.surfaceContainerHighest),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(height: 13, width: 160, color: cs.surfaceContainerHighest),
                      const SizedBox(height: 6),
                      Container(height: 11, width: 220, color: cs.surfaceContainerHighest),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Centered empty state (`.empty-state`): icon + title + sub + action.
class PrEmpty extends StatelessWidget {
  const PrEmpty({
    super.key,
    required this.icon,
    required this.title,
    required this.sub,
    this.action,
  });

  final IconData icon;
  final String title;
  final String sub;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 28),
      child: Column(
        children: [
          Container(
            width: 64,
            height: 64,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: cs.secondaryContainer,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Icon(icon, size: 32, color: cs.onSecondaryContainer),
          ),
          const SizedBox(height: 12),
          Text(
            title,
            style: TextStyle(
              fontSize: M3Type.listTitle,
              fontWeight: FontWeight.w600,
              color: cs.onSurface,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            sub,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
          ),
          if (action != null) ...[const SizedBox(height: 14), action!],
        ],
      ),
    );
  }
}

/// Error + retry banner.
class PrError extends StatelessWidget {
  const PrError({super.key, required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.errorContainer,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          Icon(Icons.cloud_off_outlined, color: cs.onErrorContainer),
          const SizedBox(width: 12),
          Expanded(
            child: Text(message,
                style: TextStyle(fontSize: M3Type.listSub, color: cs.onErrorContainer)),
          ),
          TextButton(onPressed: onRetry, child: const Text('Retry')),
        ],
      ),
    );
  }
}

/// Async wrapper: loading -> (empty|error|data). `builder` gets the loaded list.
class PrAsync extends StatelessWidget {
  const PrAsync({
    super.key,
    required this.loading,
    required this.error,
    required this.items,
    required this.onRetry,
    required this.emptyIcon,
    required this.emptyTitle,
    required this.emptySub,
    required this.builder,
    this.emptyAction,
  });

  final bool loading;
  final String? error;
  final List<dynamic> items;
  final VoidCallback onRetry;
  final IconData emptyIcon;
  final String emptyTitle;
  final String emptySub;
  final Widget Function(BuildContext, List<dynamic>) builder;
  final Widget? emptyAction;

  @override
  Widget build(BuildContext context) {
    if (loading) return const PrSkeletonList();
    if (error != null) {
      return Column(children: [
        PrError(message: error!, onRetry: onRetry),
        const SizedBox(height: 12),
      ]);
    }
    if (items.isEmpty) {
      return PrEmpty(
        icon: emptyIcon,
        title: emptyTitle,
        sub: emptySub,
        action: emptyAction,
      );
    }
    return builder(context, items);
  }
}

/// The prototype's `.conn-banner`: an info banner with a leading icon.
class PrBanner extends StatelessWidget {
  const PrBanner({super.key, required this.icon, required this.child});
  final IconData icon;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(top: 14),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: cs.primary),
          const SizedBox(width: 10),
          Expanded(
            child: DefaultTextStyle(
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.35),
              child: child,
            ),
          ),
        ],
      ),
    );
  }
}

/// A key/value table (`.kv-table`).
class PrKvTable extends StatelessWidget {
  const PrKvTable({super.key, required this.rows});
  final List<MapEntry<String, String>> rows;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      children: [
        for (final r in rows)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: cs.outlineVariant)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(r.key,
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ),
                const SizedBox(width: 12),
                Flexible(
                  child: Text(
                    r.value,
                    textAlign: TextAlign.right,
                    style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w500,
                      color: cs.onSurface,
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// The prototype's `.progress` bar (rounded track + filled primary bar).
class PrProgress extends StatelessWidget {
  const PrProgress({super.key, required this.value, this.height = 6, this.color});
  final double value; // 0..100
  final double height;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ClipRRect(
      borderRadius: BorderRadius.circular(height),
      child: Container(
        height: height,
        color: cs.surfaceContainerHighest,
        alignment: Alignment.centerLeft,
        child: FractionallySizedBox(
          widthFactor: (value.clamp(0, 100)) / 100,
          child: Container(
            height: height,
            decoration: BoxDecoration(
              color: color ?? cs.primary,
              borderRadius: BorderRadius.circular(height),
            ),
          ),
        ),
      ),
    );
  }
}

/// Segmented control (`.subtabs` / `.segmented`).
class PrSegTabs extends StatelessWidget {
  const PrSegTabs({super.key, required this.tabs, required this.selected, required this.onSelect});
  final List<String> tabs;
  final int selected;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      height: 40,
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          for (var i = 0; i < tabs.length; i++)
            Expanded(
              child: GestureDetector(
                onTap: () => onSelect(i),
                child: AnimatedContainer(
                  duration: M3Motion.durSm,
                  curve: M3Motion.spring,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: i == selected ? cs.surface : Colors.transparent,
                    borderRadius: BorderRadius.circular(9),
                    boxShadow: i == selected ? M3Shadow.card(cs.shadow) : null,
                  ),
                  child: Text(
                    tabs[i],
                    style: TextStyle(
                      fontSize: M3Type.chip,
                      fontWeight: FontWeight.w600,
                      color: i == selected ? cs.onSurface : cs.onSurfaceVariant,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Muted small section label (`.filters-label` / `.body-small` heading).
class PrSectionLabel extends StatelessWidget {
  const PrSectionLabel(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Text(
        text.toUpperCase(),
        style: TextStyle(
          fontSize: M3Type.tiny,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.6,
          color: cs.onSurfaceVariant,
        ),
      ),
    );
  }
}

/// Status pill with tone mapping (`.pill` / `.ok` / `.warn` / `.err`).
class PrPill extends StatelessWidget {
  const PrPill(this.text, {super.key, this.tone});
  final String text;
  final PillTone? tone;

  static PillTone toneFor(String status) {
    const ok = ['Verified', 'Approved', 'Closed', 'Resolved', 'Delivered', 'Confirmed',
      'Endorsed', 'Active', 'Dispatched', 'Present', 'Paid', 'Accepted'];
    const warn = ['In Review', 'Pending', 'With Principal', 'Photo Pending', 'Open',
      'In Progress', 'Awaiting', 'Queued', 'Pending Teacher', 'Partial', 'In Production',
      'Restricted', 'Draft', 'Overdue'];
    if (ok.contains(status)) return PillTone.ok;
    if (warn.contains(status)) return PillTone.warn;
    if (status == 'Rejected' || status == 'Deactivated' || status == 'Declined' ||
        status == 'Cancelled') {
      return PillTone.err;
    }
    return PillTone.neutral;
  }

  @override
  Widget build(BuildContext context) {
    return StatusChip(text, tone: tone ?? toneFor(text), dot: true);
  }
}

/// Compact action chip (`.chip assist`).
class PrActionChip extends StatelessWidget {
  const PrActionChip(this.text, {super.key, this.icon, this.onTap, this.filled = false});
  final String text;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: filled ? cs.primary : cs.tertiaryContainer,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          height: 34,
          padding: const EdgeInsets.symmetric(horizontal: 13),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 16, color: filled ? cs.onPrimary : cs.onTertiaryContainer),
                const SizedBox(width: 6),
              ],
              Text(
                text,
                style: TextStyle(
                  fontSize: M3Type.chip,
                  fontWeight: FontWeight.w600,
                  color: filled ? cs.onPrimary : cs.onTertiaryContainer,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A filled primary button (`.btn filled`).
class PrButton extends StatelessWidget {
  const PrButton(
    this.text, {
    super.key,
    this.icon,
    this.onTap,
    this.outlined = false,
    this.error = false,
    this.block = true,
    this.small = false,
    this.expanded = false,
  });

  final String text;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool outlined;
  final bool error;
  final bool block;
  final bool small;
  final bool expanded;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final bg = error
        ? cs.errorContainer
        : outlined
            ? Colors.transparent
            : cs.primary;
    final fg = error
        ? cs.onErrorContainer
        : outlined
            ? cs.primary
            : cs.onPrimary;
    final btn = Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: outlined ? BorderSide(color: cs.primary) : BorderSide.none,
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          height: small ? 38 : 48,
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: Row(
            mainAxisSize: expanded ? MainAxisSize.max : MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[Icon(icon, size: 18, color: fg), const SizedBox(width: 8)],
              Text(text,
                  style: TextStyle(
                    fontSize: small ? M3Type.chip : M3Type.body,
                    fontWeight: FontWeight.w600,
                    color: fg,
                  )),
            ],
          ),
        ),
      ),
    );
    return block ? SizedBox(width: double.infinity, child: btn) : btn;
  }
}
