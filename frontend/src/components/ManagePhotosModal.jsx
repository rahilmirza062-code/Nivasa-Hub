import React, { useState, useEffect, useRef } from 'react';
import {
  fetchPropertyImages,
  uploadPropertyImages,
  setPrimaryPropertyImage,
  deletePropertyImage,
  reorderPropertyImages,
  getImageUrl
} from '../services/api';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_TOTAL_IMAGES = 10;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function ManagePhotosModal({
  isOpen,
  onClose,
  property,
  onPhotosUpdated
}) {
  const [images, setImages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Staged files waiting to be uploaded
  const [stagedFiles, setStagedFiles] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Action states
  const [settingPrimaryId, setSettingPrimaryId] = useState(null);
  const [deletingImageId, setDeletingImageId] = useState(null);
  const [reordering, setReordering] = useState(false);

  const fileInputRef = useRef(null);

  // Load existing images from backend
  const loadImages = async () => {
    if (!property?.id) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetchPropertyImages(property.id);
      if (res.success && res.data?.images) {
        setImages(res.data.images);
      } else {
        setErrorMessage(res.message || 'Failed to load property images.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Network error fetching images.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && property?.id) {
      loadImages();
      setStagedFiles([]);
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [isOpen, property?.id]);

  // Clean up object URLs on unmount or file reset
  useEffect(() => {
    return () => {
      stagedFiles.forEach(f => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, [stagedFiles]);

  if (!isOpen || !property) return null;

  // Process incoming file selections
  const handleFilesSelected = (filesList) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const incoming = Array.from(filesList);
    if (incoming.length === 0) return;

    const currentTotal = images.length + stagedFiles.length;
    if (currentTotal >= MAX_TOTAL_IMAGES) {
      setErrorMessage(`This property already has ${currentTotal} images. Maximum allowed is ${MAX_TOTAL_IMAGES}.`);
      return;
    }

    const availableSlots = MAX_TOTAL_IMAGES - currentTotal;
    const filesToProcess = incoming.slice(0, availableSlots);
    if (incoming.length > availableSlots) {
      setErrorMessage(`Only ${availableSlots} more image(s) can be added (limit: ${MAX_TOTAL_IMAGES}).`);
    }

    const newStaged = [];
    for (const file of filesToProcess) {
      // Validate file type
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        setErrorMessage(`File "${file.name}" rejected: Only JPG, JPEG, PNG, and WebP are allowed.`);
        continue;
      }
      // Validate size
      if (file.size > MAX_FILE_SIZE) {
        setErrorMessage(`File "${file.name}" rejected: Exceeds maximum 5 MB size limit (${formatFileSize(file.size)}).`);
        continue;
      }

      newStaged.push({
        file,
        previewUrl: URL.createObjectURL(file),
        caption: ''
      });
    }

    if (newStaged.length > 0) {
      setStagedFiles(prev => [...prev, ...newStaged]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer?.files) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  const handleRemoveStaged = (index) => {
    setStagedFiles(prev => {
      const target = prev[index];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleStagedCaptionChange = (index, value) => {
    setStagedFiles(prev => {
      const updated = [...prev];
      updated[index].caption = value;
      return updated;
    });
  };

  // Submit upload of staged files
  const handleUploadStaged = async () => {
    if (stagedFiles.length === 0 || isUploading) return;

    setIsUploading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const filesToUpload = stagedFiles.map(s => s.file);
      const captions = stagedFiles.map(s => s.caption);

      const res = await uploadPropertyImages(property.id, filesToUpload, captions);

      if (res.success && res.data?.images) {
        setImages(res.data.images);
        // Clean up previews
        stagedFiles.forEach(f => {
          if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        });
        setStagedFiles([]);
        setSuccessMessage(`Successfully uploaded ${res.data.uploaded?.length || filesToUpload.length} image(s)!`);

        // Notify parent dashboard
        if (onPhotosUpdated) {
          const primary = res.data.images.find(img => img.isPrimary);
          onPhotosUpdated(res.data.images, primary?.imageUrl || null);
        }
      } else {
        setErrorMessage(res.message || 'Failed to upload images.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Network error during image upload.');
    } finally {
      setIsUploading(false);
    }
  };

  // Set cover photo
  const handleSetPrimary = async (imageId) => {
    if (settingPrimaryId) return;

    setSettingPrimaryId(imageId);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await setPrimaryPropertyImage(property.id, imageId);
      if (res.success && res.data?.images) {
        setImages(res.data.images);
        setSuccessMessage('Cover photo updated successfully.');

        if (onPhotosUpdated) {
          const primary = res.data.images.find(img => img.isPrimary);
          onPhotosUpdated(res.data.images, primary?.imageUrl || null);
        }
      } else {
        setErrorMessage(res.message || 'Failed to set cover photo.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Network error setting cover photo.');
    } finally {
      setSettingPrimaryId(null);
    }
  };

  // Delete image
  const handleDeleteImage = async (imageId) => {
    if (deletingImageId) return;

    const confirmDelete = window.confirm('Are you sure you want to delete this photo? This action cannot be undone.');
    if (!confirmDelete) return;

    setDeletingImageId(imageId);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await deletePropertyImage(property.id, imageId);
      if (res.success && res.data?.images) {
        setImages(res.data.images);
        setSuccessMessage('Photo deleted successfully.');

        if (onPhotosUpdated) {
          const primary = res.data.images.find(img => img.isPrimary);
          onPhotosUpdated(res.data.images, primary?.imageUrl || null);
        }
      } else {
        setErrorMessage(res.message || 'Failed to delete photo.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Network error deleting photo.');
    } finally {
      setDeletingImageId(null);
    }
  };

  // Reorder images (move left/right)
  const handleMoveImage = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length || reordering) return;

    const updated = [...images];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);

    // Optimistically update UI
    setImages(updated);
    setReordering(true);

    try {
      const orderPayload = updated.map((img, idx) => ({
        id: img.id,
        displayOrder: idx
      }));

      const res = await reorderPropertyImages(property.id, orderPayload);
      if (res.success && res.data?.images) {
        setImages(res.data.images);
        if (onPhotosUpdated) {
          const primary = res.data.images.find(img => img.isPrimary);
          onPhotosUpdated(res.data.images, primary?.imageUrl || null);
        }
      } else {
        // Rollback
        loadImages();
        setErrorMessage(res.message || 'Failed to save new order.');
      }
    } catch (err) {
      loadImages();
      setErrorMessage(err.message || 'Network error reordering photos.');
    } finally {
      setReordering(false);
    }
  };

  const totalCount = images.length + stagedFiles.length;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="manage-photos-title">
      <div
        className="modal-dialog"
        style={{ maxWidth: '850px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span className="badge badge-teal">📷 Photo Gallery</span>
              <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.08)' }}>
                {images.length} of {MAX_TOTAL_IMAGES} photos
              </span>
            </div>
            <h3 id="manage-photos-title" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
              Manage Photos: {property.title}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close photos dialog"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body" style={{ overflowY: 'auto', paddingRight: '12px' }}>
          {/* Notifications */}
          {errorMessage && (
            <div className="auth-alert-error" role="alert" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="auth-alert-success" role="status" style={{ marginBottom: '16px' }}>
              <span>✓</span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* Upload Dropzone */}
          {images.length < MAX_TOTAL_IMAGES ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: isDragging ? '2px dashed var(--teal-400)' : '2px dashed var(--border-medium)',
                background: isDragging ? 'rgba(20, 184, 166, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                borderRadius: 'var(--radius-md)',
                padding: '24px 20px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                marginBottom: '20px'
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📤</div>
              <p style={{ fontWeight: 600, fontSize: '0.96rem', marginBottom: '4px' }}>
                Click to browse or drag & drop property photos here
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Supports JPG, JPEG, PNG, and WebP (up to 5 MB per file). Max {MAX_TOTAL_IMAGES} photos total.
              </p>
            </div>
          ) : (
            <div style={{
              background: 'rgba(20, 184, 166, 0.08)',
              border: '1px solid rgba(20, 184, 166, 0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 16px',
              fontSize: '0.86rem',
              color: 'var(--teal-300)',
              marginBottom: '20px',
              textAlign: 'center'
            }}>
              ℹ️ Photo limit reached: This property already has the maximum of {MAX_TOTAL_IMAGES} photos. Delete existing photos to upload new ones.
            </div>
          )}

          {/* Staged Uploads Section */}
          {stagedFiles.length > 0 && (
            <div style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid var(--border-medium)',
              borderRadius: 'var(--radius-md)',
              padding: '16px',
              marginBottom: '24px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                  Staged Photos to Upload ({stagedFiles.length})
                </strong>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleUploadStaged}
                  disabled={isUploading}
                >
                  {isUploading ? 'Uploading...' : `Upload ${stagedFiles.length} Photo(s) Now`}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                {stagedFiles.map((staged, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column'
                    }}
                  >
                    <div style={{ height: '110px', position: 'relative' }}>
                      <img
                        src={staged.previewUrl}
                        alt="Staged preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveStaged(idx)}
                        style={{
                          position: 'absolute',
                          top: '4px',
                          right: '4px',
                          background: 'rgba(0, 0, 0, 0.75)',
                          color: '#f87171',
                          border: 'none',
                          borderRadius: '50%',
                          width: '24px',
                          height: '24px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.8rem'
                        }}
                        title="Remove photo"
                      >
                        ✕
                      </button>
                    </div>
                    <div style={{ padding: '8px' }}>
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '4px' }}>
                        {staged.file.name} ({formatFileSize(staged.file.size)})
                      </p>
                      <input
                        type="text"
                        placeholder="Caption (optional)"
                        value={staged.caption}
                        onChange={(e) => handleStagedCaptionChange(idx, e.target.value)}
                        className="form-input"
                        style={{ fontSize: '0.76rem', padding: '4px 8px' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Current Gallery Section */}
          <div style={{ marginBottom: '12px' }}>
            <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '12px' }}>
              Current Listing Gallery ({images.length})
            </h4>

            {isLoading && (
              <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
                Loading photos...
              </div>
            )}

            {!isLoading && images.length === 0 && stagedFiles.length === 0 && (
              <div style={{
                padding: '36px',
                textAlign: 'center',
                background: 'rgba(255, 255, 255, 0.02)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-muted)'
              }}>
                <span style={{ fontSize: '2rem', display: 'block', marginBottom: '8px' }}>📷</span>
                <p>No photos uploaded yet for this property.</p>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
                  Add clear photos of the room, washroom, and building to boost student enquiries.
                </p>
              </div>
            )}

            {!isLoading && images.length > 0 && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
                gap: '16px'
              }}>
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: img.isPrimary ? '2px solid var(--teal-400)' : '1px solid var(--border-medium)',
                      borderRadius: 'var(--radius-md)',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      position: 'relative'
                    }}
                  >
                    {/* Thumbnail */}
                    <div style={{ height: '140px', position: 'relative', background: '#000' }}>
                      <img
                        src={getImageUrl(img.imageUrl)}
                        alt={img.caption || `Photo ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                        }}
                      />

                      {/* Primary Cover Badge */}
                      {img.isPrimary && (
                        <span style={{
                          position: 'absolute',
                          top: '8px',
                          left: '8px',
                          background: 'rgba(16, 185, 129, 0.95)',
                          color: '#000',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: 'var(--radius-pill)',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.4)'
                        }}>
                          ★ Cover Photo
                        </span>
                      )}

                      {/* Order indicator */}
                      <span style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                        background: 'rgba(0, 0, 0, 0.7)',
                        color: 'var(--text-secondary)',
                        fontSize: '0.7rem',
                        padding: '2px 6px',
                        borderRadius: 'var(--radius-sm)'
                      }}>
                        #{idx + 1}
                      </span>
                    </div>

                    {/* Meta & Actions */}
                    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'space-between' }}>
                      <p style={{
                        fontSize: '0.78rem',
                        color: img.caption ? 'var(--text-secondary)' : 'var(--text-subtle)',
                        fontStyle: img.caption ? 'normal' : 'italic',
                        marginBottom: '8px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {img.caption || 'No caption'}
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {/* Primary Cover Action */}
                        {!img.isPrimary ? (
                          <button
                            type="button"
                            className="btn btn-outline-teal btn-sm"
                            style={{ fontSize: '0.74rem', padding: '4px 8px', width: '100%' }}
                            onClick={() => handleSetPrimary(img.id)}
                            disabled={settingPrimaryId === img.id}
                          >
                            {settingPrimaryId === img.id ? 'Setting...' : '★ Set as Cover'}
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.74rem', color: '#34d399', textAlign: 'center', fontWeight: 600 }}>
                            Current Listing Cover
                          </span>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                          {/* Reorder Buttons */}
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.72rem', padding: '2px 6px' }}
                              onClick={() => handleMoveImage(idx, -1)}
                              disabled={idx === 0 || reordering}
                              title="Move photo left"
                            >
                              ◀
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.72rem', padding: '2px 6px' }}
                              onClick={() => handleMoveImage(idx, 1)}
                              disabled={idx === images.length - 1 || reordering}
                              title="Move photo right"
                            >
                              ▶
                            </button>
                          </div>

                          {/* Delete Button */}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.72rem', padding: '2px 8px', color: '#f87171' }}
                            onClick={() => handleDeleteImage(img.id)}
                            disabled={deletingImageId === img.id}
                            title="Delete photo"
                          >
                            {deletingImageId === img.id ? 'Deleting...' : '🗑 Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ borderTop: '1px solid var(--border-medium)', padding: '16px 20px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
