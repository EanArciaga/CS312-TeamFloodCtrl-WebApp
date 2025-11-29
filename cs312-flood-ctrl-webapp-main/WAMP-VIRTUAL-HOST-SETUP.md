# WAMP Virtual Host Configuration Guide

## Custom Domain Setup: http://floodctrl.local

This guide explains how to configure WAMP server to use the custom domain `floodctrl.local` for presentations and network access.

---

## Prerequisites

- WAMP Server installed (Apache + MySQL + PHP)
- Administrator access to your Windows machine
- Node.js and npm installed for the backend server

---

## Step 1: Configure Windows Hosts File

The hosts file maps domain names to IP addresses on your local machine.

### 1.1 Open Hosts File as Administrator

1. Open Notepad or your preferred text editor **as Administrator**
2. Navigate to: `C:\Windows\System32\drivers\etc\`
3. Open the file named `hosts` (no extension)

### 1.2 Add Custom Domain Entry

Add this line at the end of the file:

```
127.0.0.1       floodctrl.local
```

Save and close the file.

### 1.3 Verify Hosts File

Open Command Prompt and run:

```bash
ping floodctrl.local
```

You should see responses from `127.0.0.1`

---

## Step 2: Configure Apache Virtual Host

### 2.1 Locate Apache Configuration Files

In your WAMP installation directory (usually `C:\wamp64\` or `C:\wamp\`):

- Main config: `bin\apache\apache2.x.x\conf\httpd.conf`
- Virtual hosts: `bin\apache\apache2.x.x\conf\extra\httpd-vhosts.conf`

### 2.2 Enable Virtual Hosts Module

1. Open `httpd.conf` in a text editor as Administrator
2. Find this line and ensure it's **not commented** (no `#` at the start):

```apache
Include conf/extra/httpd-vhosts.conf
```

Save the file.

### 2.3 Configure Virtual Host

1. Open `httpd-vhosts.conf` in a text editor as Administrator
2. Add the following configuration at the end:

```apache
<VirtualHost *:80>
    ServerName floodctrl.local
    DocumentRoot "C:\wamp64\www\cs312-flood-ctrl-webapp-main\cs312-flood-ctrl-webapp-main"

    <Directory "C:\wamp64\www\cs312-flood-ctrl-webapp-main\cs312-flood-ctrl-webapp-main">
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>

    ErrorLog "logs/floodctrl-error.log"
    CustomLog "logs/floodctrl-access.log" common
</VirtualHost>
```

**IMPORTANT**: Replace the path with your actual project directory path. Use forward slashes `/` instead of backslashes `\`.

### 2.4 Keep Localhost Configuration

Make sure you also have a localhost configuration (usually already present):

```apache
<VirtualHost *:80>
    ServerName localhost
    DocumentRoot "c:/wamp64/www"
    <Directory "c:/wamp64/www">
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

---

## Step 3: Restart Apache

### Using WAMP Tray Icon:

1. Left-click the WAMP icon in system tray
2. Hover over "Apache"
3. Click "Restart Service"

### Using WAMP Console:

1. Open WAMP console
2. Click "Restart All Services"

### Check Apache Status:

- WAMP icon should be **green**
- If orange or red, check Apache error logs

---

## Step 4: Start Node.js Backend Server

The frontend needs the backend API running on port 3000.

### 4.1 Navigate to Project Directory

```bash
cd d:\COLLEGE\web-dev\finals\cs312-flood-ctrl-webapp-main\cs312-flood-ctrl-webapp-main
```

### 4.2 Install Dependencies (First Time Only)

```bash
npm install
```

### 4.3 Start the Server

```bash
node server.js
```

Or if you have nodemon installed:

```bash
npm run dev
```

You should see:

```
Server running on port 3000
Database connected successfully
```

**Keep this terminal window open** while using the application.

---

## Step 5: Access the Application

### 5.1 On the Host Machine (Your PC)

Open your web browser and navigate to:

```
http://floodctrl.local/Admin/adminSignin.html

http://floodctrl.local/ (client)
```

### 5.2 Test Backend Connection

Check that API is accessible:

```
http://floodctrl.local:3000/api/admin/auth/check
```

You should see a JSON response (likely with `success: false` if not logged in).

---

## Step 6: Network Access for Presentations

To allow other computers on the same network to access your application:

### 6.1 Find Your Local IP Address

Open Command Prompt and run:

```bash
ipconfig
```

Look for your IPv4 address under your active network adapter (usually starts with `192.168.x.x` or `10.0.x.x`)

Example: `192.168.1.100`

### 6.2 Configure Windows Firewall

1. Open "Windows Defender Firewall with Advanced Security"
2. Click "Inbound Rules" → "New Rule"
3. Select "Port" → Next
4. Select "TCP", enter ports: `80, 3000`
5. Select "Allow the connection"
6. Apply to all profiles (Domain, Private, Public)
7. Name it "FloodCtrl Presentation Access"
8. Click Finish

### 6.3 Update Hosts File on Other PCs

On each computer that needs to access your application:

1. Open `C:\Windows\System32\drivers\etc\hosts` as Administrator
2. Add this line (replace with your actual IP):
   ```
   192.168.1.100    floodctrl.local
   ```
3. Save the file

### 6.4 Test from Another PC

From another computer on the same network, open a browser:

```
http://floodctrl.local/Admin/adminSignin.html
```

---

## Troubleshooting

### Issue 1: "This site can't be reached"

**Solution**:

- Verify hosts file entry is correct
- Check WAMP is running (icon should be green)
- Restart Apache service
- Clear browser cache or use incognito mode

### Issue 2: Page loads but API calls fail

**Solution**:

- Ensure Node.js server is running on port 3000
- Check console for errors (F12 in browser)
- Verify CORS configuration in `server.js` includes floodctrl.local
- Check that MySQL is running in WAMP

### Issue 3: 403 Forbidden Error

**Solution**:

- Check virtual host `<Directory>` configuration
- Ensure `Require all granted` is set
- Verify directory path is correct
- Check file/folder permissions

### Issue 4: Other PCs can't connect

**Solution**:

- Verify firewall rules allow ports 80 and 3000
- Confirm all PCs are on the same network
- Check hosts file on client PCs has correct IP address
- Ping the host PC from client PCs to verify connectivity
- Temporarily disable antivirus/firewall to test

### Issue 5: WAMP Won't Start

**Solution**:

- Check port 80 is not already in use (Skype, IIS, etc.)
- View Apache error logs in `logs/error.log`
- Check virtual host configuration syntax
- Ensure all paths use forward slashes `/`

---

## Quick Reference Commands

### Check Apache Status:

```bash
# From WAMP bin directory
httpd.exe -t
```

### View Apache Error Log:

```bash
# Navigate to WAMP logs directory
tail -f logs/error.log
```

### Test Virtual Host Configuration:

```bash
# From Apache bin directory
httpd.exe -S
```

### Find IP Address:

```bash
ipconfig | findstr IPv4
```

### Test Network Connectivity:

```bash
ping floodctrl.local
telnet floodctrl.local 80
telnet floodctrl.local 3000
```

---

## Production Deployment Notes

For actual production deployment (beyond presentations):

1. **Use HTTPS**: Configure SSL certificates
2. **Update CORS**: Restrict to specific domains in `server.js`
3. **Environment Variables**: Use `.env` for sensitive configuration
4. **Database Security**: Use strong passwords, restrict access
5. **Session Security**: Set `secure: true` for cookies with HTTPS
6. **Firewall**: Only allow necessary ports
7. **Consider Cloud Hosting**: AWS, Azure, or DigitalOcean for production

---

## Support and Issues

If you encounter issues not covered in this guide:

1. Check Apache error logs: `wamp64/logs/apache_error.log`
2. Check Node.js console output for backend errors
3. Use browser Developer Tools (F12) to inspect network requests
4. Verify all services are running (Apache, MySQL, Node.js)

---

## Summary Checklist

Before presentations, verify:

- [ ] WAMP server is running (green icon)
- [ ] Node.js backend is running (`node server.js`)
- [ ] MySQL database is running
- [ ] Hosts file configured correctly
- [ ] Apache virtual host configured
- [ ] Firewall allows ports 80 and 3000
- [ ] Can access http://floodctrl.local/Admin/adminSignin.html
- [ ] API calls work (check browser console)
- [ ] Test from another PC on network (if needed)

---

_Last Updated: 2025-11-28_
