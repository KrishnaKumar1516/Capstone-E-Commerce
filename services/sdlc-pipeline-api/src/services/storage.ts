import { DefaultAzureCredential } from '@azure/identity';
import { BlobServiceClient } from '@azure/storage-blob';
import { NotFoundError } from '../errors/errorTypes';
import type { AppConfig } from './config';
import type { IStorageService } from './interfaces/IStorageService';

export interface BlobClientProvider {
  getClient(): BlobServiceClient;
}

function requiredConfig(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export class AzuriteBlobClientProvider implements BlobClientProvider {
  constructor(private readonly config: AppConfig) {}

  getClient(): BlobServiceClient {
    return BlobServiceClient.fromConnectionString(
      requiredConfig(this.config.storageConnectionString, 'STORAGE_CONNECTION_STRING'),
    );
  }
}

export class ManagedIdentityBlobClientProvider implements BlobClientProvider {
  constructor(private readonly config: AppConfig) {}

  getClient(): BlobServiceClient {
    const endpoint =
      this.config.azureStorageBlobEndpoint ??
      `https://${requiredConfig(this.config.azureStorageAccount, 'AZURE_STORAGE_ACCOUNT')}.blob.core.windows.net`;
    let resource: URL;
    try {
      resource = new URL(endpoint);
    } catch {
      throw new Error('Azure Blob endpoint must be a valid HTTPS resource URL');
    }
    if (
      resource.protocol !== 'https:' ||
      resource.username ||
      resource.password ||
      resource.search ||
      resource.hash ||
      (resource.pathname !== '' && resource.pathname !== '/') ||
      !resource.hostname.endsWith('.blob.core.windows.net')
    ) {
      throw new Error(
        'Azure Blob endpoint must be an HTTPS resource URL without embedded credentials',
      );
    }
    return new BlobServiceClient(endpoint, new DefaultAzureCredential());
  }
}

export class BlobStorageService implements IStorageService {
  constructor(private readonly client: BlobServiceClient) {}

  static fromProvider(provider: BlobClientProvider): BlobStorageService {
    return new BlobStorageService(provider.getClient());
  }

  async upload(
    container: string,
    name: string,
    data: Buffer,
    contentType = 'application/octet-stream',
  ): Promise<string> {
    const blob = this.client.getContainerClient(container).getBlockBlobClient(name);
    await blob.uploadData(data, { blobHTTPHeaders: { blobContentType: contentType } });
    return name;
  }

  async download(container: string, name: string): Promise<Buffer> {
    let response;
    try {
      response = await this.client.getContainerClient(container).getBlobClient(name).download();
    } catch (error) {
      const blobError = error as { statusCode?: number; code?: string };
      if (blobError.statusCode === 404 || blobError.code === 'BlobNotFound') {
        throw new NotFoundError('Artifact content', name);
      }
      throw error;
    }
    if (!response.readableStreamBody) throw new Error('Blob content is unavailable');
    const chunks: Buffer[] = [];
    for await (const chunk of response.readableStreamBody) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }

  async list(container: string): Promise<string[]> {
    const names: string[] = [];
    for await (const blob of this.client.getContainerClient(container).listBlobsFlat())
      names.push(blob.name);
    return names;
  }

  async delete(container: string, name: string): Promise<void> {
    await this.client.getContainerClient(container).deleteBlob(name);
  }

  async healthCheck(): Promise<boolean> {
    try {
      const iterator = this.client.listContainers().byPage({ maxPageSize: 1 });
      await iterator.next();
      return true;
    } catch {
      return false;
    }
  }
}
