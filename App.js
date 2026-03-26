import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native';
import AllowanceApp from './src/AllowanceApp';

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f6efe5' }}>
      <StatusBar style="dark" />
      <AllowanceApp />
    </SafeAreaView>
  );
}
