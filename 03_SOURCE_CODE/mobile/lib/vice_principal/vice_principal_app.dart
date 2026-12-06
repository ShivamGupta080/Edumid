import 'package:flutter/material.dart';

import '../api.dart';
import '../school/school_app.dart';

/// Vice Principal app — single-campus, Material You (seed #6A4FB3).
/// No finance screens (per the prototype: same set minus invoices/quotes).
///
/// LIVE: threads the real [Api] into the shared [SchoolApp] shell, which wires
/// the school-scoped /school/* endpoints the VP role may call and honest-blocks
/// the rest (R-1/R-2).
class VicePrincipalApp extends StatelessWidget {
  const VicePrincipalApp({super.key, required this.api, this.role});
  final Api api;
  final String? role;

  @override
  Widget build(BuildContext context) => SchoolApp(
        config: const SchoolRoleConfig(
          label: 'Vice Principal',
          seed: 0xFF6A4FB3,
          finance: false,
        ),
        api: api,
        role: role,
      );
}
