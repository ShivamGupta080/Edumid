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

/// C55 notification preferences screen (shared): real GET/POST
/// /notifications/preferences. Every category x channel toggle reflects the
/// caller's OWN preferences; `in_app` is locked ON (C55 mandatory), sms is
/// shown only for the SMS categories, email only for the email categories, and
/// enabling whatsapp requires explicit consent (C55).
class NotificationPrefsScreen extends StatefulWidget {
  const NotificationPrefsScreen({super.key, required this.api});
  final Api api;

  @override
  State<NotificationPrefsScreen> createState() => _NotificationPrefsScreenState();
}

class _NotificationPrefsScreenState extends State<NotificationPrefsScreen> {
  static const List<String> _categories = [
    'approval', 'proof', 'quote', 'invoice', 'payment', 'complaint',
    'account_event', 'otp', 'security_alert', 'urgent_approval', 'delivery_update',
  ];
  static const Set<String> _emailCats = {
    'approval', 'proof', 'quote', 'invoice', 'payment', 'complaint', 'account_event',
  };
  static const Set<String> _smsCats = {
    'otp', 'security_alert', 'urgent_approval', 'delivery_update',
  };

  /// C55 category → the REAL seeded `notification_events.event_key`
  /// (`backend/migrations_chain/0024_notifications.sql`). POST
  /// /notifications/preferences resolves `event_key` against that table and
  /// answers **404 EVENT_NOT_FOUND** for a category name — so the category
  /// label must never be sent as the key (live-verified on :3100).
  static const Map<String, String> _eventKeyFor = {
    'approval': 'approval.granted',
    'proof': 'proof.sent',
    'quote': 'quote.sent',
    'invoice': 'invoice.generated',
    'payment': 'payment.received',
    'complaint': 'complaint.updated',
    'account_event': 'account.changed',
    'otp': 'otp.issued',
    'security_alert': 'security.alert',
    'urgent_approval': 'approval.urgent',
    'delivery_update': 'delivery.update',
  };

  /// event_key -> {channel -> enabled}. Absent = default on (C55).
  Map<String, Map<String, bool>> _prefs = {};
  bool _loading = true;
  String? _error;
  String? _savingKey;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final rows = await widget.api.notificationPreferences();
      final m = <String, Map<String, bool>>{};
      for (final r in rows) {
        final e = (r as Map<String, dynamic>)['event_key'] as String? ?? '';
        final c = r['channel'] as String? ?? '';
        if (e.isEmpty || c.isEmpty) continue;
        m.putIfAbsent(e, () => {})[c] = r['enabled'] == true;
      }
      if (!mounted) return;
      setState(() { _prefs = m; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load notification preferences.'; _loading = false; });
    }
  }

  bool _enabled(String eventKey, String channel) =>
      _prefs[eventKey]?[channel] ?? true;

  Future<void> _toggle(String eventKey, String channel, bool value) async {
    if (channel == 'in_app') return; // C55 mandatory — never off.
    // Revert optimistically on cancel/error so the UI never lies.
    final previous = _enabled(eventKey, channel);
    setState(() {
      _prefs.putIfAbsent(eventKey, () => {})[channel] = value;
      _savingKey = '$eventKey:$channel';
    });
    try {
      var consent = false;
      if (value && channel == 'whatsapp') {
        if (!mounted) return;
        final ok = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Enable WhatsApp notifications?'),
            content: const Text(
                'WhatsApp delivery requires your explicit consent (C55). '
                'Notifications may be sent to your registered phone number.'),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Not now')),
              FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Consent & enable')),
            ],
          ),
        );
        consent = ok == true;
        if (!consent) {
          if (mounted) setState(() {
            _prefs[eventKey]?[channel] = previous;
            _savingKey = null;
          });
          return;
        }
      }
      await widget.api.setNotificationPreference(
          eventKey, channel, value, whatsappConsent: consent ? true : null);
      if (!mounted) return;
      setState(() { _savingKey = null; });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('$eventKey · $channel ${value ? 'enabled' : 'disabled'}.')));
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _prefs[eventKey]?[channel] = previous;
        _savingKey = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not save preference: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notification preferences')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        FilledButton(onPressed: _load, child: const Text('Retry')),
                      ],
                    ),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                  children: [
                    PrBanner(
                      icon: Icons.info_outline,
                      child: const Text(
                          'C55: in-app is always on. Email, SMS and WhatsApp '
                          'follow category rules; WhatsApp needs your consent.'),
                    ),
                    const SizedBox(height: 12),
                    for (final cat in _categories) ...[
                      _categoryCard(context, cat, _eventKeyFor[cat]!),
                      const SizedBox(height: 10),
                    ],
                  ],
                ),
    );
  }

  Widget _categoryCard(BuildContext context, String category, String eventKey) {
    final cs = Theme.of(context).colorScheme;
    final channels = <String>[
      'in_app',
      if (_emailCats.contains(category)) 'email',
      if (_smsCats.contains(category)) 'sms',
      'whatsapp',
    ];
    return Card(
      margin: EdgeInsets.zero,
      elevation: 0,
      color: cs.surfaceContainerLow,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(category.replaceAll('_', ' '),
                style: TextStyle(fontWeight: FontWeight.w700, color: cs.onSurface)),
            Text(eventKey,
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
            const SizedBox(height: 4),
            for (final ch in channels)
              SwitchListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                title: Text(ch == 'in_app' ? 'In-app (always on)' : ch),
                value: ch == 'in_app' ? true : _enabled(eventKey, ch),
                onChanged: ch == 'in_app'
                    ? null
                    : _savingKey == '$eventKey:$ch'
                        ? null
                        : (v) => _toggle(eventKey, ch, v),
              ),
          ],
        ),
      ),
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
                    // Both states carry the same shadow structure: lerping a
                    // null shadow into a 2-shadow list trips
                    // "Text shadow blur radius should be non-negative".
                    boxShadow: M3Shadow.card(i == selected ? cs.shadow : Colors.transparent),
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
///
/// [container]/[onContainer] let a chip sit on a coloured surface (e.g. a hero
/// gradient) without fighting the bundle's `tertiaryContainer` pink. Defaults
/// are unchanged, so principal/vendor callers keep their exact look.
class PrActionChip extends StatelessWidget {
  const PrActionChip(
    this.text, {
    super.key,
    this.icon,
    this.onTap,
    this.filled = false,
    this.container,
    this.onContainer,
  });
  final String text;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool filled;
  final Color? container;
  final Color? onContainer;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final bg = filled ? cs.primary : (container ?? cs.tertiaryContainer);
    final fg = filled ? cs.onPrimary : (onContainer ?? cs.onTertiaryContainer);
    return Material(
      color: bg,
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
                Icon(icon, size: 16, color: fg),
                const SizedBox(width: 6),
              ],
              Text(
                text,
                style: TextStyle(
                  fontSize: M3Type.chip,
                  fontWeight: FontWeight.w600,
                  color: fg,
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
