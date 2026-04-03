/**
 * Auth API Service
 * Handles authentication with Privy and token management
 */

import { apiClient } from './client';
import type {
  PrivyAuthRequest,
  PrivyAuthResponse,
  RefreshTokenRequest,
  TokenPair,
  User,
} from '@/types/api';

/**
 * Authentication Service
 */
export class AuthService {
  /**
   * Authenticate with Privy
   * @param request Privy authentication request
   * @returns Authentication response with tokens and user
   */
  async authenticateWithPrivy(request: PrivyAuthRequest): Promise<PrivyAuthResponse> {
    const response = await apiClient.post<PrivyAuthResponse>(
      '/privy/authenticate',
      request
    );

    // Store tokens
    if (response.access_token && response.refresh_token) {
      apiClient.setTokens(response.access_token, response.refresh_token);
    }

    return response;
  }

  /**
   * Refresh access token
   * @param request Refresh token request
   * @returns New token pair
   */
  async refreshToken(request: RefreshTokenRequest): Promise<TokenPair> {
    const response = await apiClient.post<TokenPair>('/auth/refresh', request);

    // Store new tokens
    if (response.access_token && response.refresh_token) {
      apiClient.setTokens(response.access_token, response.refresh_token);
    }

    return response;
  }

  /**
   * Logout - Clear tokens
   */
  logout(): void {
    apiClient.clearTokens();
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return apiClient.isAuthenticated();
  }

  /**
   * Get access token
   */
  getAccessToken(): string | null {
    return apiClient.getAccessToken();
  }

  /**
   * Get refresh token
   */
  getRefreshToken(): string | null {
    return apiClient.getRefreshToken();
  }
}

// Export singleton instance
export const authService = new AuthService();
export default authService;
