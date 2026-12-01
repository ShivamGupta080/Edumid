import 'package:flutter/material.dart';

import '../api.dart';
import '../school/school_data.dart';
import '../school/school_theme.dart';
import 'teacher_screens.dart';

/// Teacher app — single-campus, Material You (seed #4F46E5).
///
/// Contract-backed attendance (C16/C34) loads live via [api]; the remaining
/// screens use faithful demo data from [SchoolAgg].
class TeacherApp extends StatefulWidget {
  const TeacherApp({super.key, required this.api});
  final Api api;
  static const String roleLabel = 'Teacher';

  @override
  State<TeacherApp> createState() => _TeacherAppState();
}

class _TeacherAppState extends State<TeacherApp> {
  String _current = 'home';
  final SchoolAgg _agg = SchoolAgg(gvpsMain);

  static const List<String> _core = ['home', 'classes', 'attendance'];
  static const List<String> _allScreens = [
    'home', 'classes', 'students', 'attendance', 'attdetail', 'corrections',
    'corrdetail', 'proof', 'verify', 'reprint', 'reprintdetail', 'products',
    'product', 'reports', 'timetable', 'social', 'support', 'notifications',
    'datahome', 'profile', 'more', 'addstudent',
  ];

  static const Map<String, String> _titles = {
    'home': 'Home',
    'classes': 'Classes',
    'students': 'Students',
    'attendance': 'Attendance',
    'attdetail': 'Attendance Detail',
    'corrections': 'Corrections',
    'corrdetail': 'Correction',
    'proof': 'Proof',
    'verify': 'Verify',
    'reprint': 'Reprint',
    'reprintdetail': 'Reprint Detail',
    'products': 'Products',
    'product': 'Product',
    'reports': 'Reports',
    'timetable': 'Timetable',
    'social': 'Social',
    'support': 'Support',
    'notifications': 'Notifications',
    'datahome': 'Data',
    'profile': 'Profile',
    'more': 'More',
    'addstudent': 'Add Student',
  };

  void _openMore() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final s in _allScreens)
              if (!_core.contains(s))
                ListTile(
                  leading: const Icon(Icons.chevron_right),
                  title: Text(_titles[s] ?? s),
                  onTap: () {
                    Navigator.pop(ctx);
                    setState(() => _current = s);
                  },
                ),
          ],
        ),
      ),
    );
  }

  Widget _bodyFor(String id) {
    switch (id) {
      case 'home':
        return TeacherHomeScreen(agg: _agg);
      case 'classes':
        return TeacherClassesScreen(agg: _agg);
      case 'students':
        return TeacherStudentsScreen(agg: _agg);
      case 'attendance':
        return TeacherAttendanceScreen(api: widget.api);
      case 'attdetail':
        return TeacherAttDetailScreen(agg: _agg);
      case 'corrections':
        return TeacherCorrectionsScreen(agg: _agg);
      case 'corrdetail':
        return TeacherCorrDetailScreen(agg: _agg);
      case 'proof':
        return TeacherProofScreen(agg: _agg);
      case 'verify':
        return TeacherVerifyScreen(agg: _agg);
      case 'reprint':
        return TeacherReprintScreen(agg: _agg);
      case 'reprintdetail':
        return TeacherReprintDetailScreen(agg: _agg);
      case 'products':
        return TeacherProductsScreen(agg: _agg);
      case 'product':
        return TeacherProductScreen(agg: _agg);
      case 'reports':
        return TeacherReportsScreen(agg: _agg);
      case 'timetable':
        return TeacherTimetableScreen(agg: _agg);
      case 'social':
        return TeacherSocialScreen(agg: _agg);
      case 'support':
        return TeacherSupportScreen(agg: _agg);
      case 'notifications':
        return TeacherNotificationsScreen(agg: _agg);
      case 'datahome':
        return TeacherDataHomeScreen(agg: _agg);
      case 'profile':
        return TeacherProfileScreen(agg: _agg);
      case 'addstudent':
        return TeacherAddStudentScreen(agg: _agg);
      default:
        return const SizedBox();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: SchoolTheme.fromSeed(0xFF4F46E5),
      child: Scaffold(
        appBar: AppBar(
          title: Text('EdumID · ${TeacherApp.roleLabel} — ${_titles[_current] ?? _current}'),
        ),
        body: _bodyFor(_current),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _core.contains(_current) ? _core.indexOf(_current) : 2,
          onDestinationSelected: (i) {
            if (i == 2) {
              _openMore();
            } else {
              setState(() => _current = _core[i]);
            }
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
            NavigationDestination(icon: Icon(Icons.class_), label: 'Classes'),
            NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
          ],
        ),
      ),
    );
  }
}
