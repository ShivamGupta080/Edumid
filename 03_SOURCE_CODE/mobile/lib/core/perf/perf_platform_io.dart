// CPU count on IO platforms (Android / Windows / desktop).
import 'dart:io';

int cpuCount() => Platform.numberOfProcessors;
