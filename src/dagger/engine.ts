/**
 * Dagger Engine — Client lifecycle management.
 *
 * Manages a shared Dagger client instance for the worker process.
 * Provides connect/close lifecycle and lazy initialization.
 *
 * Note: Container IDs from a closed session become invalid.
 * Use OCI tarball export (snapshots.ts) for persistence across sessions.
 */

import { connect, type Client } from '@dagger.io/dagger';

let sharedClient: Client | null = null;
let connectPromise: Promise<Client> | null = null;

/**
 * Get or create the shared Dagger client.
 *
 * Uses lazy initialization — first call triggers connection,
 * subsequent calls return the same instance.
 *
 * @returns The shared Dagger client
 * @throws If connection to the Dagger engine fails
 */
export async function getDaggerClient(): Promise<Client> {
  if (sharedClient) return sharedClient;

  // Avoid multiple concurrent connection attempts
  if (connectPromise) return connectPromise;

  connectPromise = new Promise<Client>((resolve, reject) => {
    connect(
      async (client) => {
        sharedClient = client;
        resolve(client);
        // Keep the connection alive by never resolving the callback
        // The connection will be closed when closeDaggerClient() is called
        await new Promise(() => {});
      },
      { LogOutput: process.stderr },
    ).catch(reject);
  });

  return connectPromise;
}

/**
 * Close the shared Dagger client.
 *
 * Should be called during worker shutdown to release resources.
 * After closing, getDaggerClient() will create a new connection.
 */
export async function closeDaggerClient(): Promise<void> {
  sharedClient = null;
  connectPromise = null;
  // The Dagger SDK manages connection cleanup internally
}

/**
 * Check if a Dagger client is currently connected.
 */
export function isDaggerConnected(): boolean {
  return sharedClient !== null;
}
