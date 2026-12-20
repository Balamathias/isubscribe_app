import { useSession } from '@/components/session-context';
import { Button } from '@/components/ui/button';
import { CollapsingScroll } from '@/components/ui/collapsing-scroll';
import { Field } from '@/components/ui/field';
import { StickyFooter } from '@/components/purchase/sticky-footer';
import { Tap } from '@/components/ui/tap';
import { useTokens } from '@/hooks/useTokens';
import { useUpdateProfile } from '@/services/api-hooks';
import { Tables } from '@/types/database';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

interface ProfileFormData {
  full_name: string;
  phone: string;
  email: string;
  state: string;
  username: string;
}

const ProfileUpdateScreen = () => {
  const t = useTokens();

  const { profile, user } = useSession();
  const updateProfileMutation = useUpdateProfile();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState<ProfileFormData>({
    full_name: '',
    phone: '',
    email: '',
    state: '',
    username: '',
  });

  const [errors, setErrors] = useState<Partial<ProfileFormData>>({});
  const [hasChanges, setHasChanges] = useState(false);

  // Prefill form with existing data
  useEffect(() => {
    if (profile || user) {
      const initialData = {
        full_name: profile?.full_name || user?.user_metadata?.full_name || '',
        phone: profile?.phone || user?.phone || '',
        email: profile?.email || user?.email || '',
        state: profile?.state || '',
        username: profile?.username || '',
      };
      setFormData(initialData);
    }
  }, [profile, user]);

  // Track changes
  useEffect(() => {
    if (profile) {
      const hasFormChanges =
        formData.full_name !== (profile.full_name || '') ||
        formData.phone !== (profile.phone || '') ||
        formData.email !== (profile.email || '') ||
        formData.state !== (profile.state || '') ||
        formData.username !== (profile.username || '');

      setHasChanges(hasFormChanges);
    }
  }, [formData, profile]);

  const handleInputChange = (field: keyof ProfileFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<ProfileFormData> = {};

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }

    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (formData.phone && !/^\+?[\d\s-()]{10,}$/.test(formData.phone)) {
      newErrors.phone = 'Please enter a valid phone number';
    }

    if (formData.username && formData.username.length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      const updateData: Partial<Tables<'profile'>> = {};

      if (formData.full_name.trim()) updateData.full_name = formData.full_name.trim();
      if (formData.phone.trim()) updateData.phone = formData.phone.trim();
      if (formData.email.trim()) updateData.email = formData.email.trim();
      if (formData.state.trim()) updateData.state = formData.state.trim();
      if (formData.username.trim()) updateData.username = formData.username.trim();

      const result = await updateProfileMutation.mutateAsync(updateData);

      if (result.data) {
        Toast.show({
          type: 'success',
          text1: 'Profile Updated',
          text2: 'Your profile has been updated successfully.',
        });

        queryClient.invalidateQueries({ queryKey: ['getUserProfile'] });
        setHasChanges(false);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Update Failed',
          text2: (result.error as any)?.message || 'Failed to update profile. Please try again.',
        });
      }
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: error.message || 'An unexpected error occurred',
      });
    }
  };

  const handleReset = () => {
    setFormData({
      full_name: profile?.full_name || user?.user_metadata?.full_name || '',
      phone: profile?.phone || user?.phone || '',
      email: profile?.email || user?.email || '',
      state: profile?.state || '',
      username: profile?.username || '',
    });
    setErrors({});
  };

  const getInitials = () => {
    return formData.full_name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const avatarUrl = user?.user_metadata?.picture || profile?.avatar;
  const initials = getInitials();

  const field = (key: keyof ProfileFormData, label: string, icon: keyof typeof Ionicons.glyphMap, extra: object = {}) => (
    <Field label={label} icon={icon} value={formData[key]} onChangeText={(v) => handleInputChange(key, v)} error={errors[key]} {...extra} />
  );

  const saving = updateProfileMutation.isPending;

  return (
    <>
      <CollapsingScroll title="Edit profile" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 160, gap: 22 }}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 4 }}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={{ width: 96, height: 96, borderRadius: 48 }} />
          ) : (
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.primary, fontSize: 34, fontWeight: '700' }}>{initials || '?'}</Text>
            </View>
          )}
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{formData.full_name || 'Your name'}</Text>
            {!!formData.username && <Text style={{ color: t.muted, fontSize: 15 }}>@{formData.username}</Text>}
          </View>
        </View>

        <View style={{ gap: 14 }}>
          {field('full_name', 'Full name', 'person-outline', { autoCapitalize: 'words', textContentType: 'name', autoComplete: 'name' })}
          {field('username', 'Username', 'at', { autoCapitalize: 'none', autoCorrect: false })}
        </View>
        <View style={{ gap: 14 }}>
          {field('email', 'Email', 'mail-outline', { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false, textContentType: 'emailAddress' })}
          {field('phone', 'Phone number', 'call-outline', { keyboardType: 'phone-pad', textContentType: 'telephoneNumber' })}
          {field('state', 'State', 'location-outline', { autoCapitalize: 'words' })}
        </View>
      </CollapsingScroll>

      {hasChanges && (
        <StickyFooter>
          <View style={{ gap: 6 }}>
            <Button label="Save changes" loading={saving} onPress={handleSave} />
            <Tap haptic="selection" onPress={handleReset} wrapStyle={{ alignSelf: 'center' }} style={{ paddingVertical: 8, paddingHorizontal: 16 }}>
              <Text style={{ color: t.muted, fontSize: 15, fontWeight: '600' }}>Discard changes</Text>
            </Tap>
          </View>
        </StickyFooter>
      )}
    </>
  );
};

export default ProfileUpdateScreen;
