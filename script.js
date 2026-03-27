// ========== USER ROLES & AUTHENTICATION SYSTEM ==========
// Default users with roles
let users = JSON.parse(localStorage.getItem('riftcloud_users')) || [
    { username: 'owner', password: 'owner321', role: 'owner', createdAt: new Date().toISOString() },
    { username: 'admin', password: 'riftcloudadmins1', role: 'admin', createdAt: new Date().toISOString() },
    { username: 'manager', password: 'managerog123', role: 'manager', createdAt: new Date().toISOString() },
    { username: 'staff', password: 'staff1583', role: 'staff', createdAt: new Date().toISOString() }
]

// Current logged in user
let currentUser = null;

// Orders Storage
let orders = JSON.parse(localStorage.getItem('riftcloud_orders')) || [];

// UPI ID
const UPI_ID = 'johnsbiju@fam';

// EmailJS Configuration (replace with your actual keys)
(function initEmailJS() {
    // emailjs.init("YOUR_PUBLIC_KEY");
    console.log('EmailJS ready - add your API key to enable email notifications');
})();

// Save users to localStorage
function saveUsers() {
    localStorage.setItem('riftcloud_users', JSON.stringify(users));
}

// ========== AUTHENTICATION FUNCTIONS ==========
function login(username, password) {
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
        currentUser = { ...user };
        localStorage.setItem('riftcloud_current_user', JSON.stringify(currentUser));
        return true;
    }
    return false;
}

function logout() {
    currentUser = null;
    localStorage.removeItem('riftcloud_current_user');
    closeAllModals();
}

function getCurrentUser() {
    if (!currentUser) {
        const saved = localStorage.getItem('riftcloud_current_user');
        if (saved) {
            currentUser = JSON.parse(saved);
        }
    }
    return currentUser;
}

function hasPermission(requiredRole) {
    const user = getCurrentUser();
    if (!user) return false;
    
    const roleHierarchy = {
        'owner': 4,
        'admin': 3,
        'manager': 2,
        'staff': 1
    };
    
    return roleHierarchy[user.role] >= roleHierarchy[requiredRole];
}

// ========== ADMIN MANAGEMENT FUNCTIONS ==========
function addAdmin(username, password, role) {
    if (!hasPermission('admin')) {
        alert('You don\'t have permission to add admins');
        return false;
    }
    
    if (users.find(u => u.username === username)) {
        alert('Username already exists!');
        return false;
    }
    
    users.push({
        username: username,
        password: password,
        role: role,
        createdAt: new Date().toISOString()
    });
    saveUsers();
    updateAdminsList();
    alert(`Admin ${username} added successfully!`);
    return true;
}

function deleteAdmin(username) {
    if (!hasPermission('admin')) {
        alert('You don\'t have permission to delete admins');
        return false;
    }
    
    if (username === 'owner') {
        alert('Cannot delete the owner account!');
        return false;
    }
    
    if (username === currentUser?.username) {
        alert('Cannot delete your own account!');
        return false;
    }
    
    users = users.filter(u => u.username !== username);
    saveUsers();
    updateAdminsList();
    alert(`Admin ${username} deleted successfully!`);
    return true;
}

function changePassword(username, oldPassword, newPassword) {
    const user = users.find(u => u.username === username);
    if (!user) return false;
    
    if (user.password !== oldPassword) {
        alert('Current password is incorrect!');
        return false;
    }
    
    if (newPassword.length < 4) {
        alert('Password must be at least 4 characters!');
        return false;
    }
    
    user.password = newPassword;
    saveUsers();
    
    if (currentUser?.username === username) {
        currentUser.password = newPassword;
        localStorage.setItem('riftcloud_current_user', JSON.stringify(currentUser));
    }
    
    alert('Password changed successfully!');
    return true;
}

function updateAdminsList() {
    const adminsTable = document.getElementById('adminsTable');
    if (!adminsTable) return;
    
    const adminUsers = users.filter(u => u.username !== 'owner');
    adminsTable.innerHTML = '';
    
    adminUsers.forEach(user => {
        const adminDiv = document.createElement('div');
        adminDiv.className = 'admin-item';
        adminDiv.innerHTML = `
            <div class="admin-info">
                <strong>${user.username}</strong>
                <span class="admin-role role-${user.role}">${user.role.toUpperCase()}</span>
                <small>Created: ${new Date(user.createdAt).toLocaleDateString()}</small>
            </div>
            ${hasPermission('admin') && user.username !== currentUser?.username ? 
                `<button onclick="deleteAdmin('${user.username}')" class="delete-admin-btn">Delete</button>` : ''}
        `;
        adminsTable.appendChild(adminDiv);
    });
}
// ========== ORDER MANAGEMENT FUNCTIONS ==========
function createOrder(service, amount, customerName, customerEmail, customerId) {
    const order = {
        id: 'RIFT' + Date.now() + Math.random().toString(36).substr(2, 4).toUpperCase(),
        service: service,
        amount: amount,
        status: 'pending',
        statusHistory: [{ status: 'pending', timestamp: new Date().toISOString(), note: 'Order placed' }],
        customerName: customerName,
        customerEmail: customerEmail,
        customerId: customerId || 'Not provided',
        timestamp: new Date().toISOString(),
        transactionId: 'TXN' + Math.random().toString(36).substr(2, 8).toUpperCase(),
        completedAt: null
    };
    orders.unshift(order);
    saveOrders();
    sendEmailNotification(order);
    return order;
}

function saveOrders() {
    localStorage.setItem('riftcloud_orders', JSON.stringify(orders));
}

function updateOrder(orderId, updates) {
    const order = orders.find(o => o.id === orderId);
    if (order) {
        Object.assign(order, updates);
        if (updates.status && updates.status !== order.status) {
            order.statusHistory.push({
                status: updates.status,
                timestamp: new Date().toISOString(),
                note: `Status changed to ${updates.status}`
            });
        }
        saveOrders();
        updateStaffDashboard();
        return true;
    }
    return false;
}

function deleteOrder(orderId) {
    if (!hasPermission('manager')) {
        alert('You don\'t have permission to delete orders!');
        return false;
    }
    
    if (confirm('Are you sure you want to delete this order? This action cannot be undone!')) {
        orders = orders.filter(o => o.id !== orderId);
        saveOrders();
        updateStaffDashboard();
        alert('Order deleted successfully!');
        return true;
    }
    return false;
}

function getOrderById(orderId) {
    return orders.find(o => o.id === orderId);
}

// ========== EMAIL NOTIFICATION ==========
function sendEmailNotification(order) {
    // EmailJS template - you need to set up your account at emailjs.com
    const templateParams = {
        to_email: order.customerEmail || 'customer@example.com',
        to_name: order.customerName,
        order_id: order.id,
        service: order.service,
        amount: order.amount,
        status: order.status,
        order_date: new Date(order.timestamp).toLocaleString(),
        tracking_link: `${window.location.origin}/tracking.html?id=${order.id}`
    };
    
    // Uncomment after setting up EmailJS (get keys from emailjs.com)
    /*
    emailjs.send('YOUR_SERVICE_ID', 'YOUR_TEMPLATE_ID', templateParams)
        .then(function(response) {
            console.log('Email sent successfully!', response);
        }, function(error) {
            console.log('Email failed to send:', error);
        });
    */
    
    console.log('📧 Order confirmation would be sent to:', order.customerEmail);
    console.log('🔗 Tracking link:', templateParams.tracking_link);
}
// ========== STAFF DASHBOARD FUNCTIONS ==========
function openStaffPanel() {
    if (!getCurrentUser()) {
        document.getElementById('loginModal').style.display = 'block';
        return;
    }
    updateStaffDashboard();
    document.getElementById('staffPanelModal').style.display = 'block';
}

function updateStaffDashboard() {
    const total = orders.length;
    const pending = orders.filter(o => o.status === 'pending').length;
    const completed = orders.filter(o => o.status === 'completed').length;
    const revenue = orders.filter(o => o.status === 'completed').reduce((sum, o) => sum + o.amount, 0);
    
    document.getElementById('totalOrders').textContent = total;
    document.getElementById('pendingOrders').textContent = pending;
    document.getElementById('completedOrders').textContent = completed;
    document.getElementById('totalRevenue').textContent = `₹${revenue}`;
    
    const ordersTable = document.getElementById('ordersTable');
    ordersTable.innerHTML = '';
    
    if (orders.length === 0) {
        ordersTable.innerHTML = '<p style="text-align:center; color:#aaa;">No orders yet</p>';
        return;
    }
    
    const user = getCurrentUser();
    const canEdit = hasPermission('manager');
    const canDelete = hasPermission('manager');
    
    orders.forEach(order => {
        const orderDiv = document.createElement('div');
        orderDiv.className = 'order-item';
        orderDiv.innerHTML = `
            <div class="order-info">
                <p><strong>${order.service}</strong> - ₹${order.amount}</p>
                <p>ID: ${order.id}</p>
                <p>Customer: ${order.customerName || 'N/A'} (${order.customerEmail || 'No email'})</p>
                <p>Date: ${new Date(order.timestamp).toLocaleString()}</p>
            </div>
            <div class="order-actions">
                <span class="order-status status-${order.status}">${order.status.toUpperCase()}</span>
                ${canEdit ? `<button class="edit-btn" onclick="openEditOrder('${order.id}')"><i class="fas fa-edit"></i> Edit</button>` : ''}
                ${canDelete ? `<button class="delete-btn" onclick="deleteOrder('${order.id}')"><i class="fas fa-trash"></i> Delete</button>` : ''}
                ${order.status === 'pending' && hasPermission('staff') ? 
                    `<button class="complete-btn" onclick="updateOrderStatus('${order.id}', 'completed')">Complete</button>` : ''}
            </div>
        `;
        ordersTable.appendChild(orderDiv);
    });
    
    const adminBtn = document.getElementById('adminSettingsBtn');
    if (adminBtn) {
        adminBtn.style.display = hasPermission('admin') ? 'inline-block' : 'none';
    }
}

function updateOrderStatus(orderId, newStatus) {
    if (updateOrder(orderId, { status: newStatus })) {
        updateStaffDashboard();
        alert(`Order ${orderId} marked as ${newStatus}!`);
    }
}

function openEditOrder(orderId) {
    const order = getOrderById(orderId);
    if (!order) return;
    
    document.getElementById('editOrderId').value = order.id;
    document.getElementById('editService').value = order.service;
    document.getElementById('editAmount').value = order.amount;
    document.getElementById('editStatus').value = order.status;
    document.getElementById('editCustomerName').value = order.customerName || '';
    document.getElementById('editOrderModal').style.display = 'block';
}

function saveOrderEdit() {
    const orderId = document.getElementById('editOrderId').value;
    const updates = {
        service: document.getElementById('editService').value,
        amount: parseFloat(document.getElementById('editAmount').value),
        status: document.getElementById('editStatus').value,
        customerName: document.getElementById('editCustomerName').value
    };
    
    if (updateOrder(orderId, updates)) {
        document.getElementById('editOrderModal').style.display = 'none';
        updateStaffDashboard();
        alert('Order updated successfully!');
    }
}
// ========== PAYMENT FUNCTIONS ==========
let currentOrder = null;

function openPayment(service, amount) {
    const modal = document.getElementById('upiModal');
    document.getElementById('modalService').textContent = service;
    document.getElementById('modalAmount').textContent = amount;
    
    const upiString = `upi://pay?pa=${UPI_ID}&pn=RiftCloud&am=${amount}&cu=INR`;
    document.getElementById('qrCode').innerHTML = '';
    new QRCode(document.getElementById('qrCode'), {
        text: upiString,
        width: 200,
        height: 200
    });
    
    currentOrder = { service, amount, timestamp: new Date().toISOString() };
    modal.style.display = 'block';
}

function confirmPayment() {
    if (!currentOrder) return;
    
    const discordUsername = document.getElementById('customerDiscord').value;
    const customerEmail = document.getElementById('customerEmail').value;
    
    if (!discordUsername) {
        alert('Please enter your Discord username for delivery!');
        return;
    }
    
    if (!customerEmail) {
        alert('Please enter your email to receive invoice!');
        return;
    }
    
    const newOrder = createOrder(
        currentOrder.service,
        currentOrder.amount,
        discordUsername,
        customerEmail,
        'Not provided'
    );
    
    alert(`✅ Order Confirmed!\n\nOrder ID: ${newOrder.id}\nService: ${newOrder.service}\nAmount: ₹${newOrder.amount}\n\nSave this Order ID for tracking!\n\nInvoice sent to: ${customerEmail}\n\nWe'll contact you on Discord within 24 hours.`);
    
    closeModal();
    document.getElementById('paymentConfirmed').checked = false;
    document.getElementById('confirmPaymentBtn').disabled = true;
    document.getElementById('customerDiscord').value = '';
    document.getElementById('customerEmail').value = '';
    currentOrder = null;
}

// ========== UI FUNCTIONS ==========
function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
}

function closeModal() {
    closeAllModals();
}

function scrollToPackages() {
    document.getElementById('packages').scrollIntoView({ behavior: 'smooth' });
}

// ========== GLOBAL FUNCTIONS ==========
function changePassword() {
    const currentPwd = document.getElementById('currentPassword').value;
    const newPwd = document.getElementById('newPassword').value;
    const confirmPwd = document.getElementById('confirmPassword').value;
    
    if (newPwd !== confirmPwd) {
        alert('New passwords do not match!');
        return;
    }
    
    if (changePassword(currentUser.username, currentPwd, newPwd)) {
        document.getElementById('changePasswordModal').style.display = 'none';
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
    }
}

function addAdmin() {
    const username = document.getElementById('newAdminUsername').value;
    const password = document.getElementById('newAdminPassword').value;
    const role = document.getElementById('newAdminRole').value;
    
    if (!username || !password) {
        alert('Please fill all fields!');
        return;
    }
    
    addAdmin(username, password, role);
    document.getElementById('newAdminUsername').value = '';
    document.getElementById('newAdminPassword').value = '';
}

// ========== EVENT LISTENERS & INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    // Login form
    document.getElementById('loginForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        
        if (login(username, password)) {
            document.getElementById('loginModal').style.display = 'none';
            openStaffPanel();
        } else {
            alert('Invalid credentials!');
        }
    });
    
    // Staff login button
    document.getElementById('staffLoginBtn')?.addEventListener('click', () => {
        if (getCurrentUser()) {
            openStaffPanel();
        } else {
            document.getElementById('loginModal').style.display = 'block';
        }
    });
    
    // Admin settings button
    document.getElementById('adminSettingsBtn')?.addEventListener('click', () => {
        updateAdminsList();
        document.getElementById('adminSettingsModal').style.display = 'block';
    });
    
    // Change password button
    document.getElementById('changePasswordBtn')?.addEventListener('click', () => {
        document.getElementById('changePasswordModal').style.display = 'block';
    });
    
    // Payment confirmation checkbox
    document.getElementById('paymentConfirmed')?.addEventListener('change', (e) => {
        const btn = document.getElementById('confirmPaymentBtn');
        btn.disabled = !e.target.checked;
    });
    
    // Close buttons
    document.querySelectorAll('.close, .close-login, .close-staff, .close-admin, .close-password, .close-edit').forEach(btn => {
        btn.onclick = () => closeAllModals();
    });
    
    window.onclick = (event) => {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    };
    
    // Generate floating particles
    const particleContainer = document.querySelector('.floating-particles');
    if (particleContainer) {
        for (let i = 0; i < 100; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle-dot';
            const size = Math.random() * 4 + 2;
            const duration = Math.random() * 15 + 10;
            const drift = (Math.random() - 0.5) * 200;
            const left = Math.random() * 100;
            particle.style.cssText = `
                width: ${size}px;
                height: ${size}px;
                left: ${left}%;
                --duration: ${duration}s;
                --drift: ${drift};
                animation-delay: ${Math.random() * 10}s;
            `;
            particleContainer.appendChild(particle);
        }
    }
    
    // Star field animation
    const canvas = document.getElementById('starCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        let stars = [];
        let width, height;
        
        function initStars() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width;
            canvas.height = height;
            stars = [];
            for (let i = 0; i < 300; i++) {
                stars.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    radius: Math.random() * 2,
                    alpha: Math.random() * 0.5 + 0.2,
                    speed: Math.random() * 0.5 + 0.1
                });
            }
        }
        
        function animateStars() {
            if (!ctx) return;
            ctx.clearRect(0, 0, width, height);
            for (let star of stars) {
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
                ctx.fill();
                star.y += star.speed;
                if (star.y > height) {
                    star.y = 0;
                    star.x = Math.random() * width;
                }
            }
            requestAnimationFrame(animateStars);
        }
        
        window.addEventListener('resize', initStars);
        initStars();
        animateStars();
    }
    
    // Card hover effects
    document.querySelectorAll('.premium-card, .package-card').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            const rotateX = (y - centerY) / 25;
            const rotateY = (centerX - x) / 25;
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-5px)`;
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateY(0)';
        });
    });
});

// Console welcome message
console.log('%c✨ RIFTCLOUD DEVELOPMENT STUDIO ✨', 'color: #00ffff; font-size: 18px; font-weight: bold;');
console.log('%c💳 UPI ID: johnsbiju@fam', 'color: #ff66ff; font-size: 14px;');
console.log('%c🔐 Owner: owner / owner123', 'color: #ff66ff; font-size: 12px;');
console.log('%c🔐 Admin: admin / riftcloud2024', 'color: #00ffff; font-size: 12px;');
console.log('%c🔐 Manager: manager / manager123', 'color: #ff9900; font-size: 12px;');
console.log('%c🔐 Staff: staff / staff123', 'color: #00ff00; font-size: 12px;');
console.log('%c📧 Email notifications ready - add EmailJS keys to enable', 'color: #ff9900; font-size: 12px;');