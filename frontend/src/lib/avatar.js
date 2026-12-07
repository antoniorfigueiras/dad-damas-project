// Endereço da foto de perfil (servida pela API em /storage/photos)
export function avatarUrl(user) {
  if (!user?.photo_avatar_filename) return null
  return `${import.meta.env.VITE_API_URL}/storage/photos/${user.photo_avatar_filename}`
}
