import React from "react";
import { FolderOpen, Upload } from "lucide-react";

interface FolderSelectorProps {
  onFolderSelect: (files: File[]) => void;
  isProcessing: boolean;
}

const FolderSelector: React.FC<FolderSelectorProps> = ({
  onFolderSelect,
  isProcessing,
}) => {
  const handleFolderSelect = async () => {
    if (isProcessing) return;

    try {
      // Try File System Access API first
      if ("showDirectoryPicker" in window) {
        const dirHandle = await (window as any).showDirectoryPicker({
          mode: "read",
        });

        const files: File[] = [];
        for await (const [name, fileHandle] of dirHandle.entries()) {
          if (fileHandle.kind === "file") {
            const file = await fileHandle.getFile();
            if (file.type.startsWith("image/")) {
              files.push(file);
            }
          }
        }
        files.forEach((file) => {
          console.log(file.name, file.size); // check for non-zero size
        });
        onFolderSelect(files);
        return;
      }
    } catch (error) {
      console.error("Directory picker failed:", error);
    }

    // Fallback to input with webkitdirectory
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.webkitdirectory = true;
    input.accept = "image/*";

    input.onchange = (e) => {
      const files = Array.from((e.target as HTMLInputElement).files || []);
      onFolderSelect(files.filter((file) => file.type.startsWith("image/")));
    };

    input.click();
  };

  return (
    <div className="text-center py-12">
      <div className="max-w-md mx-auto">
        <div className="mb-8">
          <FolderOpen className="mx-auto h-16 w-16 text-blue-500 mb-4" />
          <h2 className="text-2xl font-semibold text-gray-800 mb-2">
            Select Image Folder
          </h2>
          <p className="text-gray-600">
            Choose a folder containing scanned images. Each image will be
            processed to automatically detect and crop individual photos. No
            images are uploaded anywhere; everything is processed locally in
            your browser.
          </p>
        </div>

        <button
          onClick={handleFolderSelect}
          disabled={isProcessing}
          className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Upload className="mr-2 h-5 w-5" />
          {isProcessing ? "Processing..." : "Select Folder"}
        </button>
      </div>
    </div>
  );
};

export default FolderSelector;
