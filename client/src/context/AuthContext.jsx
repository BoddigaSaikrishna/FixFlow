import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { apiRequest, ensureCsrfToken } from '../lib/api.js'
import AuthContext from './authContext.js'

async function requestCurrentUser() {
  await ensureCsrfToken()
  const { user } = await apiRequest('/auth/me')
  return user
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  const refreshSession = useCallback(async () => {
    setIsLoading(true)

    try {
      const currentUser = await requestCurrentUser()
      setSessionError('')
      setUser(currentUser)
    } catch (error) {
      setUser(null)
      if (error.status !== 401) {
        setSessionError(error.message)
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  const retrySession = refreshSession

  useEffect(() => {
    let isCurrent = true

    requestCurrentUser()
      .then((currentUser) => {
        if (isCurrent) {
          setSessionError('')
          setUser(currentUser)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setUser(null)
          if (error.status !== 401) {
            setSessionError(error.message)
          }
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const { user: signedInUser } = await apiRequest('/auth/login', {
      method: 'POST',
      body: credentials,
    })
    setSessionError('')
    setUser(signedInUser)
    return signedInUser
  }, [])

  const register = useCallback(async (details) => {
    const { user: newUser } = await apiRequest('/auth/register', {
      method: 'POST',
      body: details,
    })
    setSessionError('')
    setUser(newUser)
    return newUser
  }, [])

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST' })
    setUser(null)
  }, [])

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser)
  }, [])

  const value = useMemo(
    () => ({
      user,
      isLoading,
      sessionError,
      refreshSession,
      retrySession,
      login,
      register,
      logout,
      updateUser,
    }),
    [
      user,
      isLoading,
      sessionError,
      refreshSession,
      retrySession,
      login,
      register,
      logout,
      updateUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthProvider }
