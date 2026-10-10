import React from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function MainLayout({ children, healthData, isHealthLoading }) {
  return (
    <div className="layout-wrapper">
      <Navbar healthData={healthData} isHealthLoading={isHealthLoading} />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
