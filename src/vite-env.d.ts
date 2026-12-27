/// <reference types="vite/client" />

interface Window {
  electronAPI: {
    selectExportFolder: () => Promise<{ success: boolean, folderPath?: string, canceled?: boolean }>
    selectLogoImage: () => Promise<{ success: boolean, dataUrl?: string, error?: string, canceled?: boolean }>
    saveImageToPath: (data: { base64Data: string, fileName: string, folderPath: string }) => Promise<{ success: boolean, filePath?: string, error?: string }>
    saveTextToPath: (data: { content: string, fileName: string, folderPath: string }) => Promise<{ success: boolean, filePath?: string, error?: string }>
    clearExportFolder: (data: { folderPath: string }) => Promise<{ success: boolean, error?: string }>
    organizeExportFolder: (data: { folderPath: string }) => Promise<{ success: boolean, packDir?: string, error?: string }>
    saveProject: (data: any) => Promise<{ success: boolean, filePath?: string, error?: string, canceled?: boolean }>
    openProject: () => Promise<{ success: boolean, data?: any, error?: string, canceled?: boolean }>
  }
}