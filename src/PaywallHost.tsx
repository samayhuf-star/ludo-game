import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import RevenueCatUI from 'react-native-purchases-ui';
import type { PurchasesOffering } from 'react-native-purchases';

/**
 * RevenueCat's own paywall shown in a full-screen modal, with a small close X that
 * appears after CLOSE_DELAY_MS so the offer can be read first.
 * showPaywallModal() resolves when the paywall closes (purchase, restore or close).
 */
export const CLOSE_DELAY_MS = 3000;

type Request = { offering?: PurchasesOffering; resolve: () => void };
let listener: ((r: Request | null) => void) | null = null;
let pending: Request | null = null;

export function showPaywallModal(offering?: PurchasesOffering): Promise<void> {
  return new Promise((resolve) => {
    const req = { offering, resolve };
    if (listener) listener(req);
    else {
      pending = req;
    }
  });
}

export function PaywallHost() {
  const [req, setReq] = useState<Request | null>(null);
  const [showClose, setShowClose] = useState(false);

  useEffect(() => {
    listener = setReq;
    if (pending) {
      setReq(pending);
      pending = null;
    }
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!req) return;
    setShowClose(false);
    const t = setTimeout(() => setShowClose(true), CLOSE_DELAY_MS);
    return () => clearTimeout(t);
  }, [req]);

  const close = () => {
    const r = req;
    setReq(null);
    r?.resolve();
  };

  return (
    <Modal visible={!!req} animationType="slide" presentationStyle="fullScreen" onRequestClose={showClose ? close : undefined}>
      <View style={{ flex: 1 }}>
        {req ? (
          <RevenueCatUI.Paywall
            options={{ offering: req.offering ?? null, displayCloseButton: false }}
            onPurchaseCompleted={close}
            onRestoreCompleted={close}
            onDismiss={close}
          />
        ) : null}
        {showClose ? (
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={14}
            testID="close-paywall"
            style={{ position: 'absolute', top: 56, right: 18, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>✕</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}
