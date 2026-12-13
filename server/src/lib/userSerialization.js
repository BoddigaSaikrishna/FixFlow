function toPublicUser(user) {
  const value = typeof user.toObject === 'function' ? user.toObject() : user

  return {
    id: String(value._id || value.id),
    name: value.name,
    email: value.email,
    role: value.role,
    createdAt: value.createdAt,
    notificationPreferences: {
      assignments: value.notificationPreferences?.assignments ?? true,
      statusChanges: value.notificationPreferences?.statusChanges ?? true,
      comments: value.notificationPreferences?.comments ?? true,
    },
  }
}

module.exports = { toPublicUser }
