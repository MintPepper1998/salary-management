import './globals.css';

export const metadata = {
  title: 'Commission Manager | Salary Management',
  description: 'Hobbing Commission Management System - Track employee commissions, manage operations, and generate reports.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
