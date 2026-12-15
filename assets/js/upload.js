// Strimmer creator file-selection and validation preview.
// This deliberately does not upload or persist file bytes.
(() => {
  const picker = document.getElementById("creation-file");
  const category = document.getElementById("creation-category");
  const info = document.getElementById("upload-file-info");
  const dropzone = document.querySelector(".upload-dropzone");
  const MAX_BYTES = 50 * 1024 * 1024;
  const rules = {
    Ebooks: [".html", ".htm", ".pdf", ".epub", ".doc", ".docx", ".ppt", ".pptx", ".txt", ".rtf"],
    Stories: [".html", ".htm", ".pdf", ".epub", ".doc", ".docx", ".ppt", ".pptx", ".txt", ".rtf"],
    Art: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".pdf"],
    Audio: [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"],
    Music: [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"]
  };
  window.StrimmerSelectedFile = null;
  window.StrimmerSelectedBlob = null;
  window.StrimmerSelectedFileKind = null;

  const sizeLabel = bytes => bytes < 1024 * 1024
    ? (bytes / 1024).toFixed(1) + " KB"
    : (bytes / (1024 * 1024)).toFixed(1) + " MB";

  function clearFile() {
    picker.value = "";
    window.StrimmerSelectedFile = null;
    window.StrimmerSelectedBlob = null;
    window.StrimmerSelectedFileKind = null;
    info.classList.add("hidden");
    info.innerHTML = "";
    dropzone.classList.remove("hidden");
  }
  window.StrimmerClearSelectedFile = clearFile;

  function showError(message) {
    clearFile();
    if (typeof showToast === "function") showToast(message);
  }


  const coverPicker=document.getElementById("creation-cover");
  const coverInfo=document.getElementById("cover-file-info");
  const coverDropzone=document.querySelector('label[for="creation-cover"]');
  window.StrimmerSelectedCoverBlob=null;
  let coverPreviewUrl=null;
  window.StrimmerClearSelectedCover=()=>{
    coverPicker.value="";window.StrimmerSelectedCoverBlob=null;
    if(coverPreviewUrl){URL.revokeObjectURL(coverPreviewUrl);coverPreviewUrl=null;}
    coverInfo.classList.add("hidden");coverInfo.innerHTML="";coverDropzone.classList.remove("hidden");
  };
  coverPicker.addEventListener("change",()=>{
    const file=coverPicker.files?.[0];if(!file)return;
    if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)){window.StrimmerClearSelectedCover();showToast("Choose a JPG, PNG, WebP or GIF cover image.");return;}
    if(file.size>8*1024*1024){window.StrimmerClearSelectedCover();showToast("Cover artwork must be 8 MB or smaller.");return;}
    window.StrimmerSelectedCoverBlob=file;
    coverPreviewUrl=URL.createObjectURL(file);
    coverInfo.innerHTML="<img class=\"cover-upload-preview\" alt=\"Selected cover preview\"><div><strong></strong><span></span></div><button type=\"button\" id=\"remove-selected-cover\">Remove</button>";
    coverInfo.querySelector("img").src=coverPreviewUrl;
    coverInfo.querySelector("strong").textContent=file.name;
    coverInfo.querySelector("span").textContent=file.type+" · "+sizeLabel(file.size);
    coverInfo.classList.remove("hidden");coverDropzone.classList.add("hidden");
    document.getElementById("remove-selected-cover").addEventListener("click",window.StrimmerClearSelectedCover);
  });

  picker.addEventListener("change", () => {
    const file = picker.files && picker.files[0];
    if (!file) return;
    const extension = "." + (file.name.split(".").pop() || "").toLowerCase();
    const allowed = rules[category.value] || [];
    if (!allowed.includes(extension)) {
      showError("That file type is not supported for " + category.value + ".");
      return;
    }
    if (file.size > MAX_BYTES) {
      showError("This file is larger than the 50 MB limit.");
      return;
    }
    if (file.size === 0) {
      showError("That file appears to be empty. Choose another file.");
      return;
    }
    window.StrimmerSelectedBlob = file;
    window.StrimmerSelectedFileKind = [".html", ".htm"].includes(extension) ? "html-story" : [".ppt", ".pptx"].includes(extension) ? "presentation" : "file";
    window.StrimmerSelectedFile = {
      name: file.name,
      type: file.type || "Unknown file type",
      size: file.size,
      sizeLabel: sizeLabel(file.size),
      extension,
      selectedAt: new Date().toISOString()
    };
    info.innerHTML = "<div><strong></strong><span></span></div><button type=\"button\" id=\"remove-selected-file\">Remove</button>";
    info.querySelector("strong").textContent = file.name;
    info.querySelector("span").textContent = (file.type || extension.toUpperCase() + " file") + " · " + sizeLabel(file.size);
    info.classList.remove("hidden");
    dropzone.classList.add("hidden");
    document.getElementById("remove-selected-file").addEventListener("click", clearFile);
  });

  category.addEventListener("change", () => {
    if (!window.StrimmerSelectedFile) return;
    const extension = window.StrimmerSelectedFile.extension;
    if (!(rules[category.value] || []).includes(extension)) {
      clearFile();
      if (typeof showToast === "function") showToast("The selected file does not match the new category. Choose another file.");
    }
  });
})();