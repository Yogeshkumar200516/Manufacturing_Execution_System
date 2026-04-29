import React from 'react';
import './App.css';
import AppLayout from './AppLayout/AppLayout';
import { CustomThemeProvider } from './context/ThemeContext';

function App() {

  return (
    <>
      <CustomThemeProvider>
        <AppLayout />
      </CustomThemeProvider>
    </>
  )
}

export default App
