import React, { useState, useEffect, useRef } from 'react';
import { createProperty, updateProperty, fetchPropertyById, uploadPropertyImages } from '../services/api';

const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_PROPERTY_IMAGES = 10;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

const SAMPLE_PHOTO_PRESETS = [
  {
    name: 'Cozy Studio',
    url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
    caption: 'Comfortable Single Studio with Study Desk'
  },
  {
    name: 'Twin PG Room',
    url: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
    caption: 'Twin Sharing Room with Individual Wardrobes'
  },
  {
    name: 'Executive Flat',
    url: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
    caption: 'Modern Furnished 1BHK Apartment'
  },
  {
    name: 'Washroom / Bath',
    url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
    caption: 'Clean Attached Washroom'
  }
];

export default function PropertyFormModal({
  isOpen,
  onClose,
  propertyToEdit = null,
  onSuccess,
  onPropertySaved
}) {
  const isEditing = Boolean(propertyToEdit);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [propertyType, setPropertyType] = useState('single_room');
  const [targetTenant, setTargetTenant] = useState('any');
  const [rentMonthly, setRentMonthly] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [furnishing, setFurnishing] = useState('semi_furnished');
  const [availableFrom, setAvailableFrom] = useState('');
  const [rulesAndRestrictions, setRulesAndRestrictions] = useState('');
  const [images, setImages] = useState([
    { image_url: '', caption: '', is_primary: true }
  ]);
  const [imageInputMode, setImageInputMode] = useState('upload'); // 'upload' | 'url'
  const [stagedFiles, setStagedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');

  // Pre-fill form when editing an existing listing
  useEffect(() => {
    let isCancelled = false;

    if (propertyToEdit) {
      setTitle(propertyToEdit.title || '');
      setDescription(propertyToEdit.description || '');
      setAddress(propertyToEdit.address || '');
      setCity(propertyToEdit.city || '');
      setState(propertyToEdit.state || '');
      setPostalCode(propertyToEdit.postalCode || '');
      setPropertyType(propertyToEdit.propertyType || 'single_room');
      setTargetTenant(propertyToEdit.targetTenant || 'any');
      setRentMonthly(propertyToEdit.rentMonthly ? String(propertyToEdit.rentMonthly) : '');
      setDepositAmount(propertyToEdit.depositAmount !== undefined ? String(propertyToEdit.depositAmount) : '');
      setFurnishing(propertyToEdit.furnishing || 'semi_furnished');
      setAvailableFrom(propertyToEdit.availableFrom ? propertyToEdit.availableFrom.substring(0, 10) : '');
      setRulesAndRestrictions(propertyToEdit.rulesAndRestrictions || '');

      if (Array.isArray(propertyToEdit.images) && propertyToEdit.images.length > 0) {
        setImages(propertyToEdit.images.map(img => ({
          image_url: img.imageUrl || img.image_url || '',
          caption: img.caption || '',
          is_primary: Boolean(img.isPrimary || img.is_primary)
        })));
      } else if (propertyToEdit.primaryImageUrl) {
        setImages([{ image_url: propertyToEdit.primaryImageUrl, caption: 'Main Cover Photo', is_primary: true }]);
      } else {
        setImages([{ image_url: '', caption: '', is_primary: true }]);
      }

      // Fetch full details (full gallery images, rules) asynchronously if available
      if (propertyToEdit.id) {
        fetchPropertyById(propertyToEdit.id).then(res => {
          if (!isCancelled && res.success && res.data?.property) {
            const p = res.data.property;
            if (p.description) setDescription(p.description);
            if (p.rulesAndRestrictions !== undefined && p.rulesAndRestrictions !== null) {
              setRulesAndRestrictions(p.rulesAndRestrictions);
            }
            if (Array.isArray(p.images) && p.images.length > 0) {
              setImages(p.images.map(img => ({
                image_url: img.imageUrl || img.image_url || '',
                caption: img.caption || '',
                is_primary: Boolean(img.isPrimary || img.is_primary)
              })));
            }
          }
        }).catch(() => {});
      }
    } else {
      // Reset defaults for creation mode
      setTitle('');
      setDescription('');
      setAddress('');
      setCity('');
      setState('');
      setPostalCode('');
      setPropertyType('single_room');
      setTargetTenant('any');
      setRentMonthly('');
      setDepositAmount('');
      setFurnishing('semi_furnished');
      setAvailableFrom('');
      setRulesAndRestrictions('');
      setImages([{ image_url: '', caption: '', is_primary: true }]);
    }
    setFormErrors([]);
    setSuccessMessage('');
    setStagedFiles([]);

    return () => {
      isCancelled = true;
    };
  }, [propertyToEdit, isOpen]);

  // Clean up object URLs on unmount or file reset
  useEffect(() => {
    return () => {
      stagedFiles.forEach(f => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, [stagedFiles]);

  if (!isOpen) return null;

  // Process incoming file selections for direct upload
  const handleFilesSelected = (filesList) => {
    setFormErrors([]);
    const incoming = Array.from(filesList);
    if (incoming.length === 0) return;

    const validUrlsCount = images.filter(i => i.image_url && i.image_url.trim()).length;
    const currentTotal = validUrlsCount + stagedFiles.length;
    if (currentTotal >= MAX_PROPERTY_IMAGES) {
      setFormErrors([`Maximum ${MAX_PROPERTY_IMAGES} photos allowed per listing.`]);
      return;
    }

    const availableSlots = MAX_PROPERTY_IMAGES - currentTotal;
    const filesToProcess = incoming.slice(0, availableSlots);
    if (incoming.length > availableSlots) {
      setFormErrors([`Only ${availableSlots} more photo(s) can be added (max: ${MAX_PROPERTY_IMAGES}).`]);
    }

    const newStaged = [];
    for (const file of filesToProcess) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setFormErrors(prev => [...prev, `File "${file.name}" rejected: Only JPG, JPEG, PNG, and WebP are allowed.`]);
        continue;
      }
      if (file.size > MAX_IMAGE_FILE_SIZE) {
        setFormErrors(prev => [...prev, `File "${file.name}" rejected: Exceeds 5 MB limit (${formatFileSize(file.size)}).`]);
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

  // Add another image URL input row
  const handleAddImageRow = () => {
    setImages(prev => [
      ...prev,
      { image_url: '', caption: '', is_primary: prev.length === 0 }
    ]);
  };

  // Remove an image row
  const handleRemoveImageRow = (index) => {
    setImages(prev => {
      const updated = prev.filter((_, idx) => idx !== index);
      // Ensure at least one image is primary if any exist
      if (updated.length > 0 && !updated.some(i => i.is_primary)) {
        updated[0].is_primary = true;
      }
      return updated.length > 0 ? updated : [{ image_url: '', caption: '', is_primary: true }];
    });
  };

  // Update a specific image field
  const handleImageChange = (index, field, value) => {
    setImages(prev => {
      return prev.map((item, idx) => {
        if (field === 'is_primary' && value === true) {
          return { ...item, is_primary: idx === index };
        }
        if (idx === index) {
          return { ...item, [field]: value };
        }
        return item;
      });
    });
  };

  // Add a preset photo
  const handleApplyPresetPhoto = (preset) => {
    setImages(prev => {
      // If the first item is empty, replace it
      if (prev.length === 1 && !prev[0].image_url) {
        return [{ image_url: preset.url, caption: preset.caption, is_primary: true }];
      }
      // Otherwise append
      return [...prev, { image_url: preset.url, caption: preset.caption, is_primary: false }];
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormErrors([]);
    setSuccessMessage('');

    // Client-side validation checks
    const errors = [];
    if (!title.trim() || title.trim().length < 3) {
      errors.push('Listing title must be at least 3 characters.');
    }
    if (!description.trim() || description.trim().length < 10) {
      errors.push('Description must be at least 10 characters.');
    }
    if (!address.trim()) {
      errors.push('Address is required.');
    }
    if (!city.trim()) {
      errors.push('City is required.');
    }
    if (!state.trim()) {
      errors.push('State is required.');
    }

    const rent = Number(rentMonthly);
    if (!rentMonthly || isNaN(rent) || rent <= 0) {
      errors.push('Monthly rent must be a positive number greater than zero.');
    }

    // Filter valid image URLs
    const sanitizedImages = images
      .filter(img => img.image_url && img.image_url.trim())
      .map((img, idx) => ({
        image_url: img.image_url.trim(),
        caption: img.caption ? img.caption.trim() : null,
        is_primary: Boolean(img.is_primary),
        display_order: idx
      }));

    for (let i = 0; i < sanitizedImages.length; i++) {
      const url = sanitizedImages[i].image_url;
      if (!/^https?:\/\//i.test(url) && !/^\/uploads\/properties\//i.test(url)) {
        errors.push(`Image #${i + 1} must start with http:// or https:// or be a valid uploaded image path`);
      }
    }

    if (sanitizedImages.length + stagedFiles.length > MAX_PROPERTY_IMAGES) {
      errors.push(`Total photos (${sanitizedImages.length + stagedFiles.length}) cannot exceed ${MAX_PROPERTY_IMAGES}.`);
    }

    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsSubmitting(true);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      postal_code: postalCode.trim() || null,
      property_type: propertyType,
      target_tenant: targetTenant,
      rent_monthly: rent,
      deposit_amount: depositAmount !== '' ? Number(depositAmount) : 0,
      furnishing,
      available_from: availableFrom || null,
      rules_and_restrictions: rulesAndRestrictions.trim() || null,
      images: sanitizedImages
    };

    try {
      let res;
      if (isEditing) {
        res = await updateProperty(propertyToEdit.id, payload);
      } else {
        res = await createProperty(payload);
      }

      if (res.success && res.data?.property) {
        let savedProp = res.data.property;

        // If files are staged for upload, upload them now
        let imageUploadWarning = '';
        if (stagedFiles.length > 0) {
          try {
            const filesToUpload = stagedFiles.map(s => s.file);
            const captions = stagedFiles.map(s => s.caption);
            const uploadRes = await uploadPropertyImages(savedProp.id, filesToUpload, captions);
            if (uploadRes.success && uploadRes.data?.images) {
              savedProp.images = uploadRes.data.images;
              savedProp.imagesCount = uploadRes.data.images.length;
              const primary = uploadRes.data.images.find(i => i.isPrimary);
              if (primary) savedProp.primaryImageUrl = primary.imageUrl;
            } else {
              imageUploadWarning = uploadRes.message || 'Listing saved, but uploaded images could not be stored. Please check photo upload in Manage Photos.';
            }
          } catch (uploadErr) {
            console.warn('[PropertyFormModal] Error uploading staged files:', uploadErr.message);
            imageUploadWarning = uploadErr.message || 'Listing saved, but image upload encountered a network error.';
          }
        }

        // Clean up staged file previews
        stagedFiles.forEach(f => {
          if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        });
        setStagedFiles([]);

        const msg = isEditing
          ? (propertyToEdit.status === 'approved'
              ? 'Listing updated! Because core details were edited, it has been resubmitted for admin review.'
              : 'Listing updated successfully!')
          : 'Accommodation listed successfully! Your property is now pending admin approval before appearing publicly.';

        setSuccessMessage(imageUploadWarning ? `${msg} Note: ${imageUploadWarning}` : msg);
        setTimeout(() => {
          const cb = onSuccess || onPropertySaved;
          if (typeof cb === 'function') cb(savedProp);
          onClose();
        }, imageUploadWarning ? 2500 : 1200);
      } else {
        if (res.status === 401) {
          setFormErrors(['Your session has expired. Please sign in again to save this listing.']);
        } else if (res.status === 403) {
          setFormErrors(['Permission denied: Only registered Room Owners can create or update accommodation listings.']);
        } else {
          const errList = Array.isArray(res.errors) && res.errors.length > 0
            ? res.errors
            : [res.message || 'Failed to save property listing'];
          setFormErrors(errList);
        }
      }
    } catch (err) {
      setFormErrors([err.message || 'An unexpected error occurred while saving']);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-dialog"
        style={{ maxWidth: '780px' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div>
            <span className="badge badge-teal" style={{ marginBottom: '6px' }}>
              🏠 Room Host Management
            </span>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800 }}>
              {isEditing ? `Edit Listing: ${propertyToEdit.title}` : 'List New Accommodation'}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ maxHeight: 'calc(85vh - 80px)', overflowY: 'auto' }}>
          {/* Moderation Policy Banner */}
          <div style={{
            background: 'var(--amber-bg)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: 'var(--radius-md)',
            padding: '14px 18px',
            marginBottom: '20px',
            fontSize: '0.86rem',
            color: 'var(--amber-400)',
            lineHeight: 1.5
          }}>
            <strong>🛡️ Campus Safety Policy:</strong>{' '}
            {isEditing && propertyToEdit.status === 'approved' ? (
              <span>
                You are editing an <strong>approved listing</strong>. In accordance with platform governance,
                modifying core listing details will return its status to <strong>Pending Admin Review</strong> to
                guarantee student housing authenticity.
              </span>
            ) : (
              <span>
                New accommodation listings start with <strong>Pending Admin Verification</strong> status.
                Our team will verify ownership and details before your stay appears in public student search results.
              </span>
            )}
          </div>

          {/* Feedback Alerts */}
          {formErrors.length > 0 && (
            <div className="auth-alert-error" role="alert">
              <span>⚠️</span>
              <div>
                <strong>Please resolve the following:</strong>
                <ul style={{ paddingLeft: '18px', marginTop: '6px' }}>
                  {formErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="auth-alert-success" role="status">
              <span>✓</span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate>
            {/* Title */}
            <div className="auth-field">
              <label htmlFor="prop-title">Listing Title *</label>
              <input
                id="prop-title"
                type="text"
                className="search-input"
                placeholder="e.g. Sunny Single Private Room near Delhi University"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
            </div>

            {/* Type & Tenant Target */}
            <div className="form-row-2">
              <div className="auth-field">
                <label htmlFor="prop-type">Accommodation Type *</label>
                <select
                  id="prop-type"
                  className="search-input"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                >
                  <option value="single_room">Single Private Room</option>
                  <option value="shared_room">Shared / Twin Room</option>
                  <option value="flat">Independent Flat / 1BHK / 2BHK</option>
                  <option value="pg_hostel">PG Hostel (With Food/Services)</option>
                </select>
              </div>

              <div className="auth-field">
                <label htmlFor="prop-tenant">Target Tenants</label>
                <select
                  id="prop-tenant"
                  className="search-input"
                  value={targetTenant}
                  onChange={(e) => setTargetTenant(e.target.value)}
                >
                  <option value="any">Open to All (Students or Faculty)</option>
                  <option value="student_only">Students Only</option>
                  <option value="teacher_only">Teachers & Research Faculty Only</option>
                </select>
              </div>
            </div>

            {/* Rent & Deposit */}
            <div className="form-row-2">
              <div className="auth-field">
                <label htmlFor="prop-rent">Monthly Rent (₹) *</label>
                <input
                  id="prop-rent"
                  type="number"
                  min="1"
                  step="100"
                  className="search-input"
                  placeholder="e.g. 7500"
                  value={rentMonthly}
                  onChange={(e) => setRentMonthly(e.target.value)}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="prop-deposit">Security Deposit (₹)</label>
                <input
                  id="prop-deposit"
                  type="number"
                  min="0"
                  step="100"
                  className="search-input"
                  placeholder="e.g. 7500 (Leave 0 for none)"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                />
              </div>
            </div>

            {/* Furnishing & Move-in Date */}
            <div className="form-row-2">
              <div className="auth-field">
                <label htmlFor="prop-furnishing">Furnishing Status</label>
                <select
                  id="prop-furnishing"
                  className="search-input"
                  value={furnishing}
                  onChange={(e) => setFurnishing(e.target.value)}
                >
                  <option value="semi_furnished">Semi-Furnished</option>
                  <option value="fully_furnished">Fully Furnished</option>
                  <option value="unfurnished">Unfurnished</option>
                </select>
              </div>

              <div className="auth-field">
                <label htmlFor="prop-avail">Available From Date</label>
                <input
                  id="prop-avail"
                  type="date"
                  className="search-input"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                />
              </div>
            </div>

            {/* Location Section */}
            <div className="auth-field">
              <label htmlFor="prop-address">Address / Street Location *</label>
              <input
                id="prop-address"
                type="text"
                className="search-input"
                placeholder="e.g. 14 North Campus Boulevard, Near Metro Gate 2"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 0.8fr', gap: '14px' }}>
              <div className="auth-field">
                <label htmlFor="prop-city">City *</label>
                <input
                  id="prop-city"
                  type="text"
                  className="search-input"
                  placeholder="e.g. New Delhi"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="prop-state">State *</label>
                <input
                  id="prop-state"
                  type="text"
                  className="search-input"
                  placeholder="e.g. Delhi"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="prop-postal">PIN Code</label>
                <input
                  id="prop-postal"
                  type="text"
                  className="search-input"
                  placeholder="110007"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  maxLength={20}
                />
              </div>
            </div>

            {/* Description */}
            <div className="auth-field">
              <label htmlFor="prop-desc">Overview & Property Description *</label>
              <textarea
                id="prop-desc"
                className="search-input"
                rows="4"
                placeholder="Describe your accommodation, ventilation, study environment, and campus proximity in detail (minimum 10 characters)..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            {/* House Rules */}
            <div className="auth-field">
              <label htmlFor="prop-rules">House Rules & Restrictions</label>
              <input
                id="prop-rules"
                type="text"
                className="search-input"
                placeholder="e.g. Quiet hours after 10 PM, vegetarian mess, visitor hours till 8 PM"
                value={rulesAndRestrictions}
                onChange={(e) => setRulesAndRestrictions(e.target.value)}
              />
            </div>

            {/* Photo Gallery Section */}
            <div style={{ marginTop: '20px', marginBottom: '20px', borderTop: '1px solid var(--border-subtle)', paddingTop: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <h4 style={{ fontSize: '0.98rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>Listing Photo Gallery</span>
                    <span className="badge badge-teal" style={{ fontSize: '0.72rem' }}>
                      {stagedFiles.length + images.filter(i => i.image_url && i.image_url.trim()).length} / {MAX_PROPERTY_IMAGES} photos
                    </span>
                  </h4>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Add authentic photos of the room, washroom, and property.
                  </p>
                </div>

                {/* Mode Selector Tabs */}
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className={`btn ${imageInputMode === 'upload' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                    style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                    onClick={() => setImageInputMode('upload')}
                  >
                    📁 Upload Files
                  </button>
                  <button
                    type="button"
                    className={`btn ${imageInputMode === 'url' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                    style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                    onClick={() => setImageInputMode('url')}
                  >
                    🔗 Image URLs & Presets
                  </button>
                </div>
              </div>

              {/* Mode 1: Direct File Upload */}
              {imageInputMode === 'upload' && (
                <div>
                  {/* Dropzone */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: isDragging ? '2px dashed var(--teal-400)' : '2px dashed var(--border-medium)',
                      background: isDragging ? 'rgba(20, 184, 166, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      borderRadius: 'var(--radius-md)',
                      padding: '24px 16px',
                      textAlign: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginBottom: '14px'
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
                    <div style={{ fontSize: '1.8rem', marginBottom: '6px' }}>📤</div>
                    <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '4px' }}>
                      Click to browse or drop images here from laptop or mobile
                    </p>
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      Supports JPG, JPEG, PNG, and WebP (up to 5 MB each). Max {MAX_PROPERTY_IMAGES} photos total.
                    </p>
                  </div>

                  {/* Staged Files Preview Grid */}
                  {stagedFiles.length > 0 && (
                    <div style={{ marginBottom: '14px' }}>
                      <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--teal-300)', marginBottom: '8px' }}>
                        Staged for Upload ({stagedFiles.length}):
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '10px' }}>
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
                            <div style={{ height: '95px', position: 'relative' }}>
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
                                  width: '22px',
                                  height: '22px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.75rem'
                                }}
                                title="Remove photo"
                              >
                                ✕
                              </button>
                            </div>
                            <div style={{ padding: '6px 8px' }}>
                              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '3px' }}>
                                {staged.file.name} ({formatFileSize(staged.file.size)})
                              </p>
                              <input
                                type="text"
                                placeholder="Caption (optional)"
                                value={staged.caption}
                                onChange={(e) => handleStagedCaptionChange(idx, e.target.value)}
                                className="form-input"
                                style={{ fontSize: '0.74rem', padding: '3px 6px' }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isEditing && (
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', marginTop: '8px' }}>
                      💡 Tip: You can also manage existing photos, set the cover, and reorder photos anytime using the "📷 Photos" button on your dashboard.
                    </p>
                  )}
                </div>
              )}

              {/* Mode 2: URLs and Sample Presets */}
              {imageInputMode === 'url' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Enter direct image links (HTTP / HTTPS):
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline-teal btn-sm"
                      style={{ fontSize: '0.74rem', padding: '3px 8px' }}
                      onClick={handleAddImageRow}
                    >
                      + Add Another Link
                    </button>
                  </div>

                  {/* Sample Photo Presets for Quick Testing */}
                  <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Presets:</span>
                    {SAMPLE_PHOTO_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="quick-tag"
                        style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                        onClick={() => handleApplyPresetPhoto(preset)}
                        title={`Add sample photo of ${preset.caption}`}
                      >
                        + {preset.name}
                      </button>
                    ))}
                  </div>

                  {/* Image Input Rows */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {images.map((img, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-md)',
                          padding: '10px 12px',
                          display: 'grid',
                          gridTemplateColumns: '1.5fr 1fr auto auto',
                          gap: '10px',
                          alignItems: 'center'
                        }}
                      >
                        <input
                          type="url"
                          className="search-input"
                          placeholder="https://images.unsplash.com/... or image link"
                          value={img.image_url}
                          onChange={(e) => handleImageChange(idx, 'image_url', e.target.value)}
                          style={{ fontSize: '0.84rem' }}
                        />

                        <input
                          type="text"
                          className="search-input"
                          placeholder="Caption (e.g. Bedroom)"
                          value={img.caption || ''}
                          onChange={(e) => handleImageChange(idx, 'caption', e.target.value)}
                          style={{ fontSize: '0.84rem' }}
                        />

                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-secondary)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                          <input
                            type="radio"
                            name="primary_image_selection"
                            checked={img.is_primary}
                            onChange={() => handleImageChange(idx, 'is_primary', true)}
                          />
                          Cover
                        </label>

                        {images.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '4px 8px', color: '#f87171' }}
                            onClick={() => handleRemoveImageRow(idx)}
                            title="Remove photo"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Submit & Cancel Actions */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '24px', borderTop: '1px solid var(--border-subtle)', paddingTop: '18px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
                style={{ minWidth: '160px' }}
              >
                {isSubmitting ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="status-dot online"></span> Saving...
                  </span>
                ) : (
                  isEditing ? 'Save Changes' : 'Submit for Verification'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
