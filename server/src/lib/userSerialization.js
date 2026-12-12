function toPublicUser(user) {
  const value = typeof user.toObject === 'function' ? user.toObject() : user

  return {
    id: String(value._id || value.id),
    name: value.name,
    email: value.email,
    role: value.role,
    createdAt: value.createdAt,
  }
}

module.exports = { toPublicUser }
