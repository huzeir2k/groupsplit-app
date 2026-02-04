import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import AddExpenseScreen from './add-expense';
import DashboardScreen from './dashboard';
import MembersScreen from './members';

const Tab = createBottomTabNavigator();

export default function TabsLayout() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';

          if (route.name === 'dashboard') {
            iconName = 'home';
          } else if (route.name === 'add-expense') {
            iconName = 'add-circle';
          } else if (route.name === 'members') {
            iconName = 'people';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#3b82f6',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: {
          borderTopColor: '#e5e7eb',
        },
      })}
    >
      <Tab.Screen
        name="dashboard"
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
        }}
      />
      <Tab.Screen
        name="add-expense"
        component={AddExpenseScreen}
        options={{
          title: 'Add Expense',
        }}
      />
      <Tab.Screen
        name="members"
        component={MembersScreen}
        options={{
          title: 'Members',
        }}
      />
    </Tab.Navigator>
  );
}
