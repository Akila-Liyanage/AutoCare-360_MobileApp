import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import { formatShortDate, GarageDocumentSummary } from '../types/domain.types';
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface GarageDocumentsScreenProps {
  unreadNotificationsCount?: number;
  onBackPress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageDocumentsScreen: React.FC<GarageDocumentsScreenProps> = ({
  unreadNotificationsCount = 0,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [docs, setDocs] = useState<GarageDocumentSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);

  const loadDocs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const list = await garageService.getDocuments();
      setDocs(list);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load workshop documents right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDocs(false);
  }, [loadDocs]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) => {
      const veh = d.vehicle
        ? `${d.vehicle.registrationNumber} ${d.vehicle.manufacturer} ${d.vehicle.model}`.toLowerCase()
        : '';
      return (
        (d.title || '').toLowerCase().includes(q) ||
        (d.documentType || '').toLowerCase().includes(q) ||
        (d.fileName || '').toLowerCase().includes(q) ||
        veh.includes(q)
      );
    });
  }, [docs, search]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerBar}>
        <Image
          source={require('../../assets/autocare-logo.png')}
          style={styles.headerLogo}
          resizeMode="contain"
          accessible
          accessibilityLabel="AutoCare 360 Logo"
        />
        <View style={styles.headerActions}>
          <NotificationBellButton
            unreadCount={unreadNotificationsCount}
            onPress={() => onNotificationsPress?.()}
          />
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
            activeOpacity={0.7}
            accessibilityLabel="Menu"
          >
            <Ionicons name="menu-outline" size={24} color="#0f172a" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDocs(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBackPress}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Back to Garage Overview"
        >
          <Ionicons name="arrow-back" size={16} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Garage Overview</Text>
        </TouchableOpacity>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>GARAGE VAULT</Text>
          <Text style={styles.title} accessibilityRole="header">
            Workshop Documents
          </Text>
          <Text style={styles.subtitle}>
            Verified documents and service attachments uploaded by your
            workshop.
          </Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by title, type, or registration"
            placeholderTextColor="#94a3b8"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search workshop documents"
          />
          {search.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearch('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadDocs(false)}
          />
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateSub}>Loading workshop documents...</Text>
          </View>
        ) : filteredDocs.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="folder-open-outline" size={28} color="#94a3b8" />
            <Text style={styles.stateTitle}>No workshop documents found</Text>
            <Text style={styles.stateSub}>
              Documents uploaded with customer service records will appear here.
            </Text>
          </View>
        ) : (
          filteredDocs.map((doc) => {
            const vehText = doc.vehicle
              ? `${doc.vehicle.registrationNumber} · ${doc.vehicle.manufacturer} ${doc.vehicle.model}`
              : 'Customer Vehicle';
            return (
              <View key={doc._id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.docTitle}>
                      {doc.title || doc.fileName}
                    </Text>
                    <Text style={styles.vehText}>{vehText}</Text>
                    <Text style={styles.metaText}>
                      {doc.documentType} · {formatShortDate(doc.createdAt)}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() =>
                      setPreviewDoc({
                        title: doc.title || doc.fileName || 'Document',
                        documentId: doc._id,
                        fileName: doc.fileName,
                        fileUrl: doc.fileUrl,
                        mimeType: doc.mimeType,
                        documentType: doc.documentType,
                        date: formatShortDate(doc.createdAt),
                        subtitle: vehText,
                        sourceLabel: 'Verified Garage Upload',
                        statusLabel: doc.verificationStatus || 'VERIFIED',
                      })
                    }
                    activeOpacity={0.8}
                  >
                    <Ionicons name="eye-outline" size={14} color="#0056A2" />
                    <Text style={styles.viewBtnText}>View</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onGaragePress?.()}>
          <Ionicons name="business-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onJobsPress?.()}>
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onBillingPress?.()}>
          <Ionicons name="receipt-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Billing</Text>
        </TouchableOpacity>
      </View>

      <DocumentPreviewModal
        visible={Boolean(previewDoc)}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  headerBar: {
    height: 58,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerLogo: { width: 142, height: 36 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingVertical: 4,
  },
  backBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  intro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  title: { fontSize: 23, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13.5, color: '#475569', lineHeight: 19 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0f172a' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateSub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  docTitle: { fontSize: 14.5, fontWeight: '700', color: '#0f172a' },
  vehText: { fontSize: 12.5, fontWeight: '600', color: '#0056A2' },
  metaText: { fontSize: 12, color: '#64748b' },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  viewBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  bottomTabBar: {
    height: 60,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
});
