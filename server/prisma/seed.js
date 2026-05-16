// prisma/seed.js

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // 1. Create Permissions
  const permissions = [
    // User permissions
    { resource: 'user', action: 'create', description: 'Create new users' },
    { resource: 'user', action: 'read', description: 'View users' },
    { resource: 'user', action: 'update', description: 'Update users' },
    { resource: 'user', action: 'delete', description: 'Delete users' },
    { resource: 'user', action: 'manage', description: 'Full user management' },
    
    // Attachment permissions
    { resource: 'attachment', action: 'create', description: 'Upload files' },
    { resource: 'attachment', action: 'read', description: 'View files' },
    { resource: 'attachment', action: 'update', description: 'Update files' },
    { resource: 'attachment', action: 'delete', description: 'Delete files' },
    { resource: 'attachment', action: 'manage', description: 'Full attachment management' },
    
    // Dashboard permissions
    { resource: 'dashboard', action: 'read', description: 'View dashboard' },
    { resource: 'dashboard', action: 'manage', description: 'Configure dashboard' },
    
    // Settings permissions
    { resource: 'settings', action: 'read', description: 'View settings' },
    { resource: 'settings', action: 'update', description: 'Update settings' },
    { resource: 'settings', action: 'manage', description: 'Full settings access' },
  ];

  const createdPermissions = {};
  for (const perm of permissions) {
    const created = await prisma.permission.upsert({
      where: { resource_action: { resource: perm.resource, action: perm.action } },
      update: {},
      create: perm,
    });
    createdPermissions[`${perm.resource}:${perm.action}`] = created;
  }
  console.log(`  ✓ Created ${Object.keys(createdPermissions).length} permissions`);

  // 2. Create Roles
  const roles = [
    { 
      name: 'SUPER_ADMIN', 
      description: 'Full system access',
      permissions: Object.values(createdPermissions) // All permissions
    },
    { 
      name: 'ADMIN', 
      description: 'Administrative access without system settings',
      permissions: [
        createdPermissions['user:manage'],
        createdPermissions['attachment:manage'],
        createdPermissions['dashboard:manage'],
      ]
    },
    { 
      name: 'MANAGER', 
      description: 'Manage users and view all data',
      permissions: [
        createdPermissions['user:read'],
        createdPermissions['user:update'],
        createdPermissions['attachment:manage'],
        createdPermissions['dashboard:read'],
      ]
    },
    { 
      name: 'USER', 
      description: 'Standard user access',
      permissions: [
        createdPermissions['attachment:create'],
        createdPermissions['attachment:read'],
        createdPermissions['attachment:update'],
        createdPermissions['attachment:delete'],
        createdPermissions['dashboard:read'],
      ]
    },
    { 
      name: 'GUEST', 
      description: 'Read-only access',
      permissions: [
        createdPermissions['dashboard:read'],
      ]
    },
  ];

  const createdRoles = {};
  for (const role of roles) {
    const created = await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: {
        name: role.name,
        description: role.description,
        permissions: { connect: role.permissions.map(p => ({ id: p.id })) },
      },
    });
    createdRoles[role.name] = created;
  }
  console.log(`  ✓ Created ${Object.keys(createdRoles).length} roles`);

  // 3. Create System Settings
  const settings = [
    { key: 'app.name', value: 'Project Zero', category: 'general', description: 'Application name' },
    { key: 'app.timezone', value: 'UTC', category: 'general', description: 'Default timezone' },
    { key: 'auth.jwt_expiry', value: '7d', category: 'auth', description: 'JWT token expiry' },
    { key: 'auth.max_login_attempts', value: 5, category: 'auth', description: 'Max failed login attempts' },
    { key: 'storage.max_file_size', value: 5242880, category: 'storage', description: 'Max file size in bytes (5MB)' },
    { key: 'storage.allowed_mime_types', value: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], category: 'storage', description: 'Allowed file types' },
    { key: 'email.from_address', value: 'noreply@projectzero.com', category: 'email', description: 'Default from email' },
  ];

  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }
  console.log(`  ✓ Created ${settings.length} system settings`);

  // 4. Create Super Admin User
  const hashedPassword = await bcrypt.hash('Admin123!', 12);
  
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@projectzero.com' },
    update: {},
    create: {
      email: 'admin@projectzero.com',
      password: hashedPassword,
      name: 'System Administrator',
      isActive: true,
      isEmailVerified: true,
      roleId: createdRoles.SUPER_ADMIN.id,
    },
  });
  console.log('  ✓ Created Super Admin user (admin@projectzero.com / Admin123!)');

  // 5. Create Demo Users
  const demoUsers = [
    { email: 'admin@example.com', name: 'Admin User', role: 'ADMIN', password: 'Admin123!' },
    { email: 'manager@example.com', name: 'Manager User', role: 'MANAGER', password: 'Manager123!' },
    { email: 'user@example.com', name: 'Regular User', role: 'USER', password: 'User123!' },
  ];

  for (const demo of demoUsers) {
    const hashed = await bcrypt.hash(demo.password, 12);
    await prisma.user.upsert({
      where: { email: demo.email },
      update: {},
      create: {
        email: demo.email,
        password: hashed,
        name: demo.name,
        isActive: true,
        isEmailVerified: true,
        roleId: createdRoles[demo.role].id,
      },
    });
  }
  console.log(`  ✓ Created ${demoUsers.length} demo users`);

  console.log('✅ Seeding complete!');
}

main()
  .catch(e => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });