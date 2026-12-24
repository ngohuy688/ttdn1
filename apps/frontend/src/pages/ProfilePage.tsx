import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
} from '@my-org/shared-utils';
import { Avatar } from '../components/Avatar';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { ApiError } from '../services/api';
import { compressImageFile } from '../utils/image';

function isHandledAuthOrNetworkError(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    (err.status === 0 ||
      err.status === 401 ||
      err.status === 403 ||
      err.status === 503)
  );
}

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRemoveCover, setConfirmRemoveCover] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user && !editing) {
      setDisplayName(user.displayName ?? '');
      setAvatarUrl(user.avatarUrl ?? null);
      setCoverUrl(user.coverUrl ?? null);
    }
  }, [user, editing]);

  if (!user) return null;

  const activeCover = editing ? coverUrl : user.coverUrl;
  const activeAvatar = editing ? avatarUrl : user.avatarUrl;

  function openEdit() {
    setDisplayName(user?.displayName ?? '');
    setAvatarUrl(user?.avatarUrl ?? null);
    setCoverUrl(user?.coverUrl ?? null);
    setNameError(null);
    setEditing(true);
  }

  function cancelEdit() {
    setNameError(null);
    setEditing(false);
  }

  async function handleCoverUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const dataUrl = await compressImageFile(file, 1200, 420);
      if (editing) {
        setCoverUrl(dataUrl);
      } else {
        setSaving(true);
        await updateProfile({ coverUrl: dataUrl });
        notifySuccess('Cover updated.');
      }
    } catch (err) {
      if (!isHandledAuthOrNetworkError(err)) {
        notifyError(
          err instanceof Error ? err.message : 'Could not update cover.',
        );
      }
    } finally {
      setSaving(false);
    }
  }

  function requestRemoveCover() {
    if (editing) {
      setCoverUrl(null);
      return;
    }
    setConfirmRemoveCover(true);
  }

  async function confirmCoverRemoval() {
    setSaving(true);
    try {
      await updateProfile({ coverUrl: null });
      setConfirmRemoveCover(false);
      notifySuccess('Cover removed.');
    } catch (err) {
      if (!isHandledAuthOrNetworkError(err)) {
        notifyError('Could not remove cover.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const dataUrl = await compressImageFile(file, 256, 256);
      setAvatarUrl(dataUrl);
    } catch (err) {
      notifyError(
        err instanceof Error ? err.message : 'Invalid avatar image.',
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = displayName.trim();
    if (
      name.length < DISPLAY_NAME_MIN_LENGTH ||
      name.length > DISPLAY_NAME_MAX_LENGTH
    ) {
      setNameError(
        `Name must be ${DISPLAY_NAME_MIN_LENGTH}-${DISPLAY_NAME_MAX_LENGTH} characters.`,
      );
      return;
    }

    setNameError(null);
    setSaving(true);
    try {
      await updateProfile({
        displayName: name,
        avatarUrl,
        coverUrl,
      });
      setEditing(false);
      notifySuccess('Profile updated.');
    } catch (err) {
      if (!isHandledAuthOrNetworkError(err)) {
        const text =
          err instanceof ApiError && err.status === 400
            ? 'Please check your input.'
            : 'Could not save changes.';
        notifyError(text);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="profile-page">
      <div className="profile-card">
        <div
          className="profile-cover"
          style={
            activeCover
              ? { backgroundImage: `url("${activeCover}")` }
              : undefined
          }
        >
          <input
            ref={coverInputRef}
            className="visually-hidden"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleCoverUpload}
            aria-label="Upload cover image"
          />

          <div className="cover-actions">
            <button
              className="cover-button"
              type="button"
              disabled={saving}
              onClick={() => coverInputRef.current?.click()}
            >
              Change cover
            </button>
            {activeCover && (
              <button
                className="cover-button"
                type="button"
                disabled={saving}
                onClick={requestRemoveCover}
                aria-label="Remove cover"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="profile-body">
          <div className="profile-top-row">
            <div className="profile-avatar-wrap">
              <Avatar
                src={activeAvatar}
                name={editing ? displayName : user.displayName}
                email={user.email}
                size="lg"
              />
            </div>

            {!editing && (
              <button
                className="secondary-button"
                type="button"
                onClick={openEdit}
              >
                Edit
              </button>
            )}
          </div>

          {editing ? (
            <form className="profile-form" onSubmit={handleSubmit} noValidate>
              <label>
                <span>Full name</span>
                <input
                  type="text"
                  name="displayName"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  minLength={DISPLAY_NAME_MIN_LENGTH}
                  maxLength={DISPLAY_NAME_MAX_LENGTH}
                  required
                />
                {nameError && <small className="field-error">{nameError}</small>}
              </label>

              <div className="avatar-upload-row">
                <input
                  ref={avatarInputRef}
                  className="visually-hidden"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarUpload}
                  aria-label="Upload avatar image"
                />
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  Change avatar
                </button>
                {avatarUrl && (
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                  >
                    Remove avatar
                  </button>
                )}
              </div>

              <div className="form-actions">
                <button
                  className="primary-button"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button
                  className="text-button"
                  type="button"
                  onClick={cancelEdit}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <dl className="profile-details">
              <div>
                <dt>Full name</dt>
                <dd>{user.displayName || '-'}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmRemoveCover}
        title="Remove cover image?"
        message="Your current cover background will be removed."
        confirmLabel="Remove"
        danger
        busy={saving}
        onConfirm={confirmCoverRemoval}
        onCancel={() => setConfirmRemoveCover(false)}
      />
    </section>
  );
}
