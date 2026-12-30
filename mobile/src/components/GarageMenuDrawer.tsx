import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export type GarageMenuDestination =
  | 'overview'
  | 'vehicleRecords'
  | 'maintenanceStep1'
  | 'ocrReview'
  | 'quotation'
  | 'invoiceStep1'
  | 'invoiceHistory'
  | 'garageExpenses'
  | 'garageDocuments'
  | 'garageSharing'
  | 'garageAuditLogs'
  | 'garageProfile'
  | 'garageNotifications';

export interface GarageMenuDrawerProps {
  visible: boolean;
  activeScreen?: string;
  garageName?: string;
  garageEmail?: string;
  onClose: () => void;
  onNavigate: (destination: GarageMenuDestination) => void;
  onLogout: () => void;
}

interface GarageMenuItem {
  id: GarageMenuDestination;
  label: string;
  subtitle: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}

const GARAGE_MENU_ITEMS: GarageMenuItem[] = [
  {
    id: 'overview',
    label: 'Garage Overview',
    subtitle: 'Daily bay summary & quick actions',
    icon: 'home-outline',
  },
  {
    id: 'vehicleRecords',
    label: 'Vehicle Records',
    subtitle: 'Passports & linked vehicles',
    icon: 'car-sport-outline',
  },
  {
    id: 'maintenanceStep1',
    label: 'Add Service Entry',
    subtitle: 'Log new verified service record',
    icon: 'construct-outline',
  },
  {
    id: 'ocrReview',
    label: 'OCR Review',
    subtitle: 'Manual entry (OCR coming soon)',
    icon: 'scan-outline',
  },
  {
    id: 'quotation',
    label: 'Generate Quotation',
    subtitle: 'Prepare customer cost estimate',
    icon: 'document-text-outline',
  },
  {
    id: 'invoiceStep1',
    label: 'Generate Invoice',
    subtitle: 'Issue invoice & import token',
    icon: 'receipt-outline',
  },
  {
    id: 'invoiceHistory',
    label: 'Invoice History',
    subtitle: 'Issued invoices, status & QR',
    icon: 'albums-outline',
  },
  {
    id: 'garageExpenses',
    label: 'Workshop Expenses',
    subtitle: 'Log & track garage expenses',
    icon: 'wallet-outline',
  },
  {
    id: 'garageDocuments',
    label: 'Garage Documents',
    subtitle: 'Service attachments & records',
    icon: 'folder-open-outline',
  },
  {
    id: 'garageSharing',
    label: 'Shared Passports',
    subtitle: 'Active share links & revocation',
    icon: 'share-social-outline',
  },
  {
    id: 'garageAuditLogs',
    label: 'Audit Logs',
    subtitle: 'Workshop activity & security trail',
    icon: 'shield-checkmark-outline',
  },
  {
    id: 'garageProfile',
    label: 'Garage Profile',
    subtitle: 'Workshop details & verification',
    icon: 'business-outline',
  },
  {
    id: 'garageNotifications',
    label: 'Notifications',
    subtitle: 'Operational alerts & reminders',
    icon: 'notifications-outline',
  },
];

function resolveActiveGarageMenuGroup(
  activeScreen?: string
): GarageMenuDestination | null {
  if (!activeScreen) return null;
  if (activeScreen === 'overview' || activeScreen === 'serviceRecordDetail') {
    return 'overview';
  }
  if (
    activeScreen === 'vehicleRecords' ||
    activeScreen === 'vehiclePassport' ||
    activeScreen === 'vehicleServiceHistory' ||
    activeScreen === 'ownershipInfo'
  ) {
    return 'vehicleRecords';
  }
  if (
    activeScreen === 'maintenanceStep1' ||
    activeScreen === 'maintenanceStep2' ||
    activeScreen === 'maintenanceStep3'
  ) {
    return 'maintenanceStep1';
  }
  if (activeScreen === 'ocrReview') return 'ocrReview';
  if (activeScreen === 'quotation') return 'quotation';
  if (activeScreen === 'invoiceStep1' || activeScreen === 'invoiceStep2') {
    return 'invoiceStep1';
  }
  if (activeScreen === 'invoiceHistory') return 'invoiceHistory';
  if (activeScreen === 'garageExpenses') return 'garageExpenses';
  if (activeScreen === 'garageDocuments') return 'garageDocuments';
  if (activeScreen === 'garageSharing') return 'garageSharing';
  if (activeScreen === 'garageAuditLogs') return 'garageAuditLogs';
  if (activeScreen === 'garageProfile') return 'garageProfile';
  if (
    activeScreen === 'garageNotifications' ||
    activeScreen === 'garageNotificationSettings'
  ) {
    return 'garageNotifications';
  }
  return null;
}

export const GarageMenuDrawer: React.FC<GarageMenuDrawerProps> = ({
  visible,
  activeScreen,
  garageName,
  garageEmail,
  onClose,
  onNavigate,
  onLogout,
}) => {
  const activeGroup = resolveActiveGarageMenuGroup(activeScreen);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlayRoot}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close garage navigation menu"
        />

        <SafeAreaView style={styles.drawerPanel} accessibilityViewIsModal>
          {/* DRAWER HEADER */}
          <View style={styles.headerSection}>
            <View style={styles.headerTopRow}>
              <Image
                source={require('../../assets/autocare-logo.png')}
                style={styles.logo}
                resizeMode="contain"
                accessible
                accessibilityLabel="AutoCare 360 Logo"
              />

              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close menu"
              >
                <Ionicons name="close" size={21} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <View style={styles.roleBadgeRow}>
              <View style={styles.roleBadge}>
                <Ionicons name="construct-outline" size={13} color="#15803d" />
                <Text style={styles.roleBadgeText}>Garage navigation</Text>
              </View>
            </View>

            {garageName ? (
              <View style={styles.identityBox}>
                <Text style={styles.identityName} numberOfLines={1}>
                  {garageName}
                </Text>
                {garageEmail ? (
                  <Text style={styles.identityEmail} numberOfLines={1}>
                    {garageEmail}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.divider} />

          {/* SCROLLABLE GARAGE MENU ITEMS */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.menuListContent}
            showsVerticalScrollIndicator={false}
          >
            {GARAGE_MENU_ITEMS.map((item) => {
              const isActive = activeGroup === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.menuItem,
                    isActive ? styles.menuItemActive : null,
                  ]}
                  onPress={() => onNavigate(item.id)}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: isActive }}
                >
                  <View
                    style={[
                      styles.menuIconBox,
                      isActive ? styles.menuIconBoxActive : null,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={19}
                      color={isActive ? '#0056A2' : '#475569'}
                    />
                  </View>

                  <View style={styles.menuTextCol}>
                    <Text
                      style={[
                        styles.menuItemLabel,
                        isActive ? styles.menuItemLabelActive : null,
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text style={styles.menuItemSubtitle} numberOfLines={1}>
                      {item.subtitle}
                    </Text>
                  </View>

                  {isActive ? (
                    <View style={styles.activeDot} />
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#cbd5e1"
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* BOTTOM DESTRUCTIVE LOGOUT */}
          <View style={styles.footerSection}>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={onLogout}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Log Out"
            >
              <View style={styles.logoutIconBox}>
                <Ionicons name="log-out-outline" size={18} color="#dc2626" />
              </View>
              <Text style={styles.logoutText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  drawerPanel: {
    width: '82%',
    maxWidth: 320,
    backgroundColor: '#ffffff',
    height: '100%',
    borderLeftWidth: 1,
    borderLeftColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: -6, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 12,
  },
  headerSection: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logo: {
    width: 136,
    height: 34,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  identityBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 2,
  },
  identityName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  identityEmail: {
    fontSize: 11.5,
    color: '#64748b',
  },
  divider: {
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  scrollArea: {
    flex: 1,
  },
  menuListContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 5,
  },
  menuItem: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  menuItemActive: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconBoxActive: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  menuTextCol: {
    flex: 1,
    gap: 1,
  },
  menuItemLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  menuItemLabelActive: {
    color: '#0056A2',
  },
  menuItemSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0056A2',
  },
  footerSection: {
    backgroundColor: '#ffffff',
  },
  logoutButton: {
    marginHorizontal: 14,
    marginVertical: 14,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },
  logoutIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#dc2626',
  },
});

export default GarageMenuDrawer;
