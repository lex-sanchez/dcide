import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: '#6366f1',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="index" 
        options={{ 
          headerShown: false
        }} 
      />
      <Stack.Screen 
        name="login" 
        options={{ 
          title: 'Sign In',
          headerBackVisible: false 
        }} 
      />
      <Stack.Screen 
        name="register" 
        options={{ title: 'Create Account' }} 
      />
      <Stack.Screen 
        name="forgot" 
        options={{ title: 'Reset Password' }} 
      />
    </Stack>
  );
}