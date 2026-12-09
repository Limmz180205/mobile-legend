import { useState } from 'react';
import { Button, StyleSheet, TextInput, View } from 'react-native';
import { supabase } from '../services/auth/supabaseClient';
import { dialogService } from '../services/dialogService';

export default function NotesScreen() {
    const [text, setText] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSimpan = async () => {
        const value = text.trim();
        if (!value || saving) return;
        setSaving(true);
        try {
            let { error } = await supabase.from('notes').insert([{ content: value }]);
            if (error && error.code === 'PGRST204') {
                const fallback = await supabase.from('notes').insert([{ text: value }]);
                error = fallback.error;
            }
            if (error) throw new Error(error.message);
            dialogService.alert('Berhasil', 'Data berhasil disimpan!');
            setText('');
        } catch (e) {
            dialogService.alert('Gagal', e instanceof Error ? e.message : 'Gagal menyimpan catatan.');
        } finally { setSaving(false); }
    };

    return (
        <View style={styles.container}>
            <TextInput
                style={styles.input}
                placeholder="input"
                placeholderTextColor="#64748b"
                value={text}
                onChangeText={setText}
            />
            <Button title={saving ? "Menyimpan..." : "Simpan"} disabled={saving || !text.trim()} onPress={handleSimpan} color="green" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        padding: 24,
        gap: 16,
        backgroundColor: '#0b1020',
    },
    input: {
        borderWidth: 1,
        borderColor: '#243055',
        padding: 12,
        borderRadius: 6,
        fontSize: 16,
        backgroundColor: '#151c34',
        color: '#ffffff',
    },
});