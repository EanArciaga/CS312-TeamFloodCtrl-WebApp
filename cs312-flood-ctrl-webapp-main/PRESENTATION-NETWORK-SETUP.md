# Network Presentation Setup Guide

## Enabling Multi-PC Access for FloodCtrl Web Application

This guide provides step-by-step instructions for setting up the FloodCtrl application to be accessible from multiple computers during presentations or demonstrations.

---

## Overview

**Objective**: Allow multiple people to access your FloodCtrl application from their own computers during a presentation.

**What You'll Need**:
- Host PC (your computer running WAMP and Node.js)
- Client PCs (presentation attendees' computers)
- All devices on the same network (WiFi or LAN)
- Administrator access on all computers

---

## Part 1: Host PC Setup (Your Computer)

### Step 1: Find Your IP Address

1. Open **Command Prompt** (Windows Key + R, type `cmd`, press Enter)
2. Type the following command:
   ```bash
   ipconfig
   ```
3. Look for **IPv4 Address** under your active network adapter:
   - **WiFi Connection**: Look under "Wireless LAN adapter Wi-Fi"
   - **Wired Connection**: Look under "Ethernet adapter"

4. Note your IP address. It will look like:
   - `192.168.1.100` (common home networks)
   - `192.168.0.50` (alternative home networks)
   - `10.0.0.25` (some routers)

**Example Output**:
```
Wireless LAN adapter Wi-Fi:
   IPv4 Address. . . . . . . . . . . : 192.168.1.100
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1
```

### Step 2: Configure Windows Firewall

Allow incoming connections to your application:

#### Option A: Using Control Panel (Recommended)

1. Press **Windows Key**, search for **"Windows Defender Firewall"**
2. Click **"Advanced settings"** on the left
3. Click **"Inbound Rules"** in the left panel
4. Click **"New Rule..."** in the right panel
5. Configure the rule:
   - **Rule Type**: Select **"Port"** → Click **Next**
   - **Protocol and Ports**:
     - Select **"TCP"**
     - Select **"Specific local ports"**
     - Enter: `80, 3000`
     - Click **Next**
   - **Action**: Select **"Allow the connection"** → Click **Next**
   - **Profile**: Check all three boxes:
     - ✅ Domain
     - ✅ Private
     - ✅ Public
     - Click **Next**
   - **Name**: Enter `FloodCtrl Presentation Access`
   - **Description**: `Allows access to FloodCtrl web app on ports 80 and 3000`
   - Click **Finish**

#### Option B: Using PowerShell (Advanced)

Open **PowerShell as Administrator** and run:

```powershell
New-NetFirewallRule -DisplayName "FloodCtrl HTTP" -Direction Inbound -LocalPort 80 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "FloodCtrl API" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

### Step 3: Verify WAMP is Running

1. Check WAMP system tray icon is **green**
2. If not green:
   - Left-click WAMP icon
   - Click **"Start All Services"** or **"Restart All Services"**
3. Verify Apache is online by visiting: `http://localhost`

### Step 4: Start Node.js Backend Server

1. Open **Command Prompt** or **PowerShell**
2. Navigate to project directory:
   ```bash
   cd d:\COLLEGE\web-dev\finals\cs312-flood-ctrl-webapp-main\cs312-flood-ctrl-webapp-main
   ```
3. Start the server:
   ```bash
   node server.js
   ```
4. You should see:
   ```
   Server running on port 3000
   Database connected successfully
   ```

**Important**: Keep this terminal window open during your entire presentation!

### Step 5: Test Local Access

Before configuring client PCs, test on your own computer:

1. Open browser and visit:
   ```
   http://floodctrl.local/Admin/adminSignin.html
   ```
2. Try logging in with test credentials
3. Verify all features work (Map, Users, etc.)

---

## Part 2: Client PC Setup (Presentation Attendees)

Each person who needs to access your application must configure their computer:

### Method 1: Using IP Address (Simple - No Configuration)

This method requires no configuration on client PCs.

1. **Share your IP address** with attendees (e.g., `192.168.1.100`)
2. **Attendees open browser** and visit:
   ```
   http://192.168.1.100/Admin/adminSignin.html
   ```

**Pros**: Quick, no admin access needed on client PCs
**Cons**: Different URL than host PC, IP may change on restart

### Method 2: Using Custom Domain (Recommended - Requires Configuration)

This method provides the same URL on all computers.

#### Step 2.1: Edit Hosts File on Client PC

**On each client computer**:

1. Open **Notepad as Administrator**:
   - Press **Windows Key**
   - Search for **"Notepad"**
   - **Right-click** → Select **"Run as administrator"**

2. In Notepad, click **File** → **Open**

3. Navigate to: `C:\Windows\System32\drivers\etc`

4. Change file filter from "Text Documents (*.txt)" to **"All Files (*.*)"**

5. Select the file named **hosts** (no extension) and click **Open**

6. Scroll to the bottom of the file

7. Add a new line with your host PC's IP and the domain:
   ```
   192.168.1.100    floodctrl.local
   ```
   ⚠️ **Replace `192.168.1.100` with your actual IP from Step 1**

8. **Save** the file (Ctrl + S)

9. **Close** Notepad

#### Step 2.2: Test Connection from Client PC

1. Open **Command Prompt**
2. Test DNS resolution:
   ```bash
   ping floodctrl.local
   ```
   You should see replies from your host PC's IP address

3. Open browser and visit:
   ```
   http://floodctrl.local/Admin/adminSignin.html
   ```

4. The login page should load successfully

---

## Part 3: Presentation Day Checklist

### 30 Minutes Before Presentation:

- [ ] Connect host PC to venue network (WiFi or LAN)
- [ ] Find your IP address: `ipconfig`
- [ ] Start WAMP server (wait for green icon)
- [ ] Start Node.js backend: `node server.js`
- [ ] Test access on host PC: `http://floodctrl.local/Admin/adminSignin.html`
- [ ] Share IP address with attendees or help configure hosts files

### 10 Minutes Before Presentation:

- [ ] Have at least one client PC test access
- [ ] Verify login works from client PC
- [ ] Test all major features (Map, Users, navigation)
- [ ] Have backup demo credentials ready
- [ ] Keep Node.js terminal visible to monitor for errors

### During Presentation:

- [ ] Keep host PC connected to network
- [ ] Don't close Node.js terminal window
- [ ] Don't put host PC to sleep
- [ ] Monitor Node.js console for any errors

---

## Troubleshooting Common Issues

### Issue 1: Client PC Can't Access Application

**Error**: "This site can't be reached" or timeout

**Solutions**:
1. Verify all PCs are on the **same network**
   ```bash
   # On client PC, ping the host
   ping 192.168.1.100
   ```
   If no response: Check network connection

2. Check **Windows Firewall** on host PC:
   - Ensure firewall rule exists
   - Temporarily disable firewall to test
   - If it works with firewall off, reconfigure rule

3. Verify **WAMP is running** (green icon) on host PC

4. Check **Node.js server** is running (terminal should show "Server running")

5. Test with **IP address** instead of domain:
   ```
   http://192.168.1.100/Admin/adminSignin.html
   ```

### Issue 2: Page Loads but Features Don't Work

**Error**: Login fails, data doesn't load, or console shows errors

**Solutions**:
1. Check **browser console** (Press F12, click Console tab)
2. Look for errors related to:
   - `CORS` errors → Check server.js CORS configuration
   - `Failed to fetch` → Node.js server may not be running
   - `401 Unauthorized` → Session/authentication issue

3. Verify API is accessible:
   ```
   http://floodctrl.local:3000/api/admin/auth/check
   ```
   Should return JSON (not error page)

4. Ensure **MySQL is running** in WAMP

### Issue 3: Works on Host PC but Not Client PCs

**Solutions**:
1. **IP changed**: Recheck IP address with `ipconfig`
2. **Hosts file**: Verify client PCs have correct IP in hosts file
3. **Firewall**: Confirm ports 80 and 3000 are allowed
4. **Network isolation**: Some public WiFi networks block device-to-device communication

### Issue 4: Connection Drops During Presentation

**Solutions**:
1. **Host PC went to sleep**:
   - Go to Settings → System → Power & Sleep
   - Set "When plugged in, PC goes to sleep after" to **Never**

2. **Network disconnected**: Verify WiFi/LAN connection on host PC

3. **Node.js crashed**: Check terminal for errors, restart if needed

### Issue 5: Slow Performance with Many Users

**Solutions**:
1. **Database optimization**: Ensure indexes are created
2. **Close unnecessary applications** on host PC
3. **Use wired connection** instead of WiFi for host PC
4. **Limit simultaneous users** during demo

---

## Network Security Considerations

### For Presentations:
- ✅ Temporary firewall rules are acceptable
- ✅ Same network access is fine for demos
- ✅ Test credentials are okay for demonstrations

### For Production:
- ❌ Don't use hosts file modifications
- ❌ Don't expose to public internet without security
- ✅ Use proper domain name with DNS
- ✅ Implement HTTPS with SSL certificates
- ✅ Use environment variables for secrets
- ✅ Implement proper access controls

---

## Alternative: Portable Hotspot Setup

If venue network is unreliable or restricted:

### Create WiFi Hotspot from Host PC:

1. **Windows Settings** → **Network & Internet** → **Mobile hotspot**
2. Turn on **"Share my Internet connection"**
3. Set hotspot name and password
4. Have attendees connect to your hotspot
5. Your IP will typically be: `192.168.137.1`
6. Clients use: `http://192.168.137.1/Admin/adminSignin.html`

**Pros**: Complete control, no network restrictions
**Cons**: Limited range, may affect host PC performance

---

## Quick Reference Sheet for Presentation Day

Print this section and keep it handy:

### Host PC Commands:
```bash
# Find IP address
ipconfig

# Start backend server
cd d:\COLLEGE\web-dev\finals\cs312-flood-ctrl-webapp-main\cs312-flood-ctrl-webapp-main
node server.js

# Test connection
ping localhost
curl http://localhost:3000
```

### Client PC Setup:
```
Hosts file location: C:\Windows\System32\drivers\etc\hosts
Add line: 192.168.1.100    floodctrl.local
```

### Access URLs:
```
Host PC: http://floodctrl.local/Admin/adminSignin.html
Client PC (Method 1): http://[HOST_IP]/Admin/adminSignin.html
Client PC (Method 2): http://floodctrl.local/Admin/adminSignin.html
API Test: http://floodctrl.local:3000/api/admin/auth/check
```

### Test Credentials:
```
Username: admin
Password: 123
```

---

## FAQ

**Q: Do I need to reconfigure everything if my IP changes?**
A: Yes, if using custom domain method. IP address method requires sharing new IP only.

**Q: How many people can access simultaneously?**
A: Depends on host PC specs. Typically 10-20 users should work fine for demos.

**Q: Can people access from different WiFi networks?**
A: No, all devices must be on the same local network.

**Q: What if the venue doesn't allow device-to-device communication?**
A: Use portable hotspot method or request network exception from IT.

**Q: Do client PCs need to install anything?**
A: No, only hosts file modification (Method 2) or just use IP address (Method 1).

**Q: Can I use this setup for remote presentations (Zoom, Teams)?**
A: No, this is local network only. For remote, consider ngrok or cloud deployment.

---

## Support Contacts

For technical issues during presentation:

1. Check Node.js console for error messages
2. Check browser console (F12) for frontend errors
3. Review [WAMP-VIRTUAL-HOST-SETUP.md](./WAMP-VIRTUAL-HOST-SETUP.md) for configuration issues
4. Review [IMPLEMENTATION-SUMMARY.md](./IMPLEMENTATION-SUMMARY.md) for system overview

---

*Good luck with your presentation!*

*Last Updated: 2025-11-28*
