============================================================
FLOODCTRL - COMPLETE SETUP GUIDE (CLIENT + ADMIN + NODE.JS)
============================================================

This file explains how to install, configure, and run the
entire FloodCtrl system including:

- WAMP (Client side)
- Node.js backend (Admin side)
- Database setup
- Custom local domain (floodctrl.local)
- How other devices can connect

------------------------------------------------------------
1. REQUIREMENTS
------------------------------------------------------------

Install the following before starting:

- WAMP Server
- Node.js v14 or higher
- VS Code + Live Server extension (optional)
- MySQL / phpMyAdmin (included in WAMP)

------------------------------------------------------------
2. PROJECT FOLDER LOCATION
------------------------------------------------------------

Place your project folder (cs312-flood-ctrl-webapp) inside:

C:/ --> wamp64 --> www

Your structure should look like:

C:\wamp64\www\cs312-flood-ctrl-webapp\Client\
C:\wamp64\www\cs312-flood-ctrl-webapp\Admin\
C:\wamp64\www\cs312-flood-ctrl-webapp\server.js
C:\wamp64\www\cs312-flood-ctrl-webapp\config\database.js
...

------------------------------------------------------------
3. DATABASE SETUP (phpMyAdmin)
------------------------------------------------------------

1. Start WAMP (icon must turn GREEN)
2. Open phpMyAdmin in browser:
   http://localhost/phpmyadmin
3. Create database:
   floodctrl-mid
4. Import the SQL file provided with the project
5. Confirm that tables, data, and stored procedures exist

------------------------------------------------------------
4. CONFIGURE APACHE VHOST
------------------------------------------------------------

Open the file:

C:\wamp64\bin\apache\apache2.4.54\conf\extra\httpd-vhosts.conf

Add the following:

<VirtualHost *:80>
    ServerName floodctrl.local
    DocumentRoot "C:/wamp64/www/cs312-flood-ctrl-webapp"
    <Directory "C:/wamp64/www/cs312-flood-ctrl-webapp">
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>

Save the file.

------------------------------------------------------------
5. EDIT HOSTS FILE
------------------------------------------------------------

Open Notepad as Administrator and open:

C:\Windows\System32\drivers\etc\hosts

Add this line at the bottom:

<ip address> floodctrl.local

Save and close.

------------------------------------------------------------
6. RESTART WAMP
------------------------------------------------------------

Left-click the WAMP icon → Restart All Services

------------------------------------------------------------
7. NODE.JS BACKEND SETUP (ADMIN SIDE)
------------------------------------------------------------

(make sure to check port number in config-->database.js if it matches your pc's port number)

Open terminal inside the project folder:

cd C:\wamp64\www\cs312-flood-ctrl-webapp

Install dependencies:

npm install

Run the backend:

npm start

Expected output:

🚀 Server is running on http://localhost:${PORT}
📝 Admin API endpoints available at /api/admin/*

------------------------------------------------------------
8. ACCESSING THE SYSTEM
------------------------------------------------------------

A. CLIENT SIDE (via WAMP)
-------------------------

http://floodctrl.local/Client/home.html

B. ADMIN SIDE (requires Node.js backend)
----------------------------------------

http://floodctrl.local/Admin/adminSignin.html

------------------------------------------------------------
9. ALLOWING OTHER DEVICES ON THE SAME NETWORK
------------------------------------------------------------

On the host machine:
- Run "ipconfig" in CMD
- Copy your IPv4 address (e.g., 192.168.x.x)

On another device’s HOSTS file:
Add this line:

192.168.x.x floodctrl.local

Other devices can now access:

http://floodctrl.local/Client/home.html
http://floodctrl.local/Admin/adminSignin.html

(Node.js backend must be running on your PC)

------------------------------------------------------------
10. IMPORTANT URL SUMMARY
------------------------------------------------------------

(localhost)
http://localhost/Client/home.html
http://localhost/Admin/adminSignin.html

(custom domain)
http://floodctrl.local/Client/home.html
http://floodctrl.local/Admin/adminSignin.html

============================================================
END OF README
============================================================
