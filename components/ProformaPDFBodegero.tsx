import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  Image
} from "@react-pdf/renderer";

// Puedes registrar fuentes personalizadas si lo deseas
// Font.register({ family: 'Roboto', src: 'https://...' });

const styles = StyleSheet.create({
  page: {
    padding: 24,
    fontSize: 10,
    fontFamily: 'Helvetica',
    backgroundColor: '#fff',
  },
  section: {
    marginBottom: 8,
  },
  resumenBox: {
    border: '1pt solid #333',
    borderRadius: 4,
    backgroundColor: '#f8f9fa',
    padding: 8,
    width: 200,
    marginLeft: 'auto',
    marginBottom: 8,
    marginTop: 8,
  },
  resumenTitle: {
    fontWeight: 'bold',
    fontSize: 11,
    color: '#222',
    marginBottom: 4,
  },
  resumenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 1,
    fontSize: 10,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontWeight: 'bold',
    fontSize: 12,
    color: '#0a3d62',
    marginTop: 4,
    paddingTop: 3,
    borderTop: '1pt solid #ddd',
  },
  avisoBox: {
    backgroundColor: '#fffbe6',
    border: '1pt solid #ffe066',
    borderRadius: 3,
    padding: 6,
    marginBottom: 6,
  },
  avisoTitle: {
    color: '#b8860b',
    fontWeight: 'bold',
    marginBottom: 2,
    fontSize: 10,
  },
  avisoText: {
    color: '#7a5c00',
    fontWeight: 500,
    fontSize: 9,
    lineHeight: 1.3,
  },
  firmas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  firmaBox: {
    width: '45%',
    alignItems: 'center',
  },
  firmaLinea: {
    borderTop: '1pt solid #888',
    width: '100%',
    marginTop: 30,
    marginBottom: 2,
  },
  firmaLabel: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#333',
  },
  firmaSub: {
    fontSize: 7,
    color: '#666',
  },
});

export function ProformaPDFBodegero({ data }: { data: any }) {

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* CABECERA DE EMPRESA */}
        <View style={[styles.section, { alignItems: 'center', borderBottom: '1pt solid #bbb', paddingBottom: 4, marginBottom: 6 }]}>  
          {data.entidad?.logo && (
            <Image src={data.entidad.logo} style={{ height: 40, marginBottom: 2 }} />
          )}
          <Text style={{ fontSize: 8, color: '#444' }}>{data.entidad?.direccion || ''}</Text>
          <Text style={{ fontSize: 8, color: '#444' }}>Tel: {data.entidad?.telefono || ''} | Email: {data.entidad?.email || ''}</Text>
        </View>

        {/* TÍTULO Y DATOS DE PROFORMA */}
        <View style={[styles.section, { alignItems: 'center', marginBottom: 6 }]}>  
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0a3d62', marginBottom: 2 }}>PROFORMA</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
            <Text style={{ fontSize: 9 }}>Número: <Text style={{ fontFamily: 'Courier', fontSize: 9 }}>{data.numero}</Text></Text>
            <Text style={{ fontSize: 9, marginLeft: 12 }}>Fecha: {data.fecha ? new Date(data.fecha.includes('T') ? data.fecha : data.fecha + 'T00:00:00').toLocaleDateString('es-ES') : ''}</Text>
          </View>
        </View>        {/* DATOS DE CLIENTE Y VEHÍCULO */}
        <View style={[styles.section, { flexDirection: 'row', gap: 8 }]}>  
          {/* Cliente */}
          <View style={{ flex: 1, border: '1pt solid #bbb', borderRadius: 3, padding: 5, marginRight: 4 }}>
            <Text style={{ fontWeight: 'bold', color: '#222', marginBottom: 1, fontSize: 9 }}>DATOS DEL CLIENTE</Text>
            <Text style={{ fontSize: 8 }}>Nombre: {data.cliente?.nombre || ''}</Text>
            <Text style={{ fontSize: 8 }}>RUC/CI: {data.cliente?.ruc || ''}</Text>
            <Text style={{ fontSize: 8 }}>Dirección: {data.cliente?.direccion || ''}</Text>
            <Text style={{ fontSize: 8 }}>Teléfono: {data.cliente?.telefono || ''}</Text>
            <Text style={{ fontSize: 8 }}>Email: {data.cliente?.email || ''}</Text>
            <Text style={{ fontSize: 8 }}>Regional: {data.regional || ''}</Text>
          </View>
          {/* Vehículo */}
          <View style={{ flex: 1, border: '1pt solid #bbb', borderRadius: 3, padding: 5 }}>
            <Text style={{ fontWeight: 'bold', color: '#222', marginBottom: 1, fontSize: 9 }}>DATOS DEL VEHÍCULO</Text>
            <Text style={{ fontSize: 8 }}>Marca: {data.vehiculo?.marca || ''}</Text>
            <Text style={{ fontSize: 8 }}>Modelo: {data.vehiculo?.modelo || ''}</Text>
            <Text style={{ fontSize: 8 }}>Año: {data.vehiculo?.anio || ''}</Text>
            <Text style={{ fontSize: 8 }}>Color: {data.vehiculo?.color || ''}</Text>
            <Text style={{ fontSize: 8 }}>Placa: {data.vehiculo?.placa || ''}</Text>
            <Text style={{ fontSize: 8 }}>Kilometraje: {(data.vehiculo?.km ?? data.vehiculo?.kilometraje) || ''} {( (data.vehiculo?.km ?? data.vehiculo?.kilometraje) ? 'km' : '' )}</Text>
            <Text style={{ fontSize: 8 }}>Nº Chasis: {data.vehiculo?.chasis || data.vehiculo?.numero_chasis || data.vehiculo?.nro_chasis || ''}</Text>
          </View>
        </View>

        {/* DESCRIPCIÓN DEL TRABAJO */}
        <View style={[styles.section, { border: '1pt solid #bbb', borderRadius: 3, padding: 5 }]}>  
          <Text style={{ fontWeight: 'bold', color: '#222', marginBottom: 1, fontSize: 9 }}>DESCRIPCIÓN DEL TRABAJO</Text>
          <Text style={{ fontSize: 8 }}>{data.descripcion || ''}</Text>
        </View>

        {/* TABLA DE ITEMS - El contenido fluirá automáticamente entre páginas */}
        <View style={[styles.section, { border: '1pt solid #bbb', borderRadius: 3, padding: 0, marginBottom: 6 }]}>
          <View style={{ flexDirection: 'row', backgroundColor: '#f1f3f4', borderBottom: '1pt solid #bbb' }} fixed>
            <Text style={{ flex: 0.8, fontWeight: 'bold', fontSize: 9, padding: 3, textAlign: 'center' }}>No.</Text>
            <Text style={{ flex: 1.2, fontWeight: 'bold', fontSize: 9, padding: 3, textAlign: 'left' }}>Codigo</Text>
            <Text style={{ flex: 3, fontWeight: 'bold', fontSize: 9, padding: 3 }}>Descripción</Text>
            <Text style={{ flex: 0.6, fontWeight: 'bold', fontSize: 9, padding: 1, textAlign: 'center' }}>Cant.</Text>
            <Text style={{ flex: 0.8, fontWeight: 'bold', fontSize: 9, padding: 1, textAlign: 'right' }}>P. Unit.</Text>
            <Text style={{ flex: 0.8, fontWeight: 'bold', fontSize: 9, padding: 3, textAlign: 'right' }}>Total</Text>
          </View>
          {data.items?.map((item: any, idx: number) => (
            <View key={idx} style={{ flexDirection: 'row', borderBottom: '1pt solid #eee' }} wrap={false}>
              <Text style={{ flex: 0.8, fontSize: 8, padding: 2, textAlign: 'center' }}>{idx + 1}</Text>
              <Text style={{ flex: 1.2, fontSize: 8, padding: 2, textAlign: 'left' }}>{item.codigo}</Text>
              <Text style={{ flex: 3, fontSize: 8, padding: 2 }}>{item.descripcion}</Text>
              <Text style={{ flex: 0.6, fontSize: 8, padding: 1, textAlign: 'center' }}>{item.cantidad}</Text>
              <Text style={{ flex: 0.8, fontSize: 8, padding: 1, textAlign: 'right' }}>${Number(item.precioUnitario).toFixed(2)}</Text>
              <Text style={{ flex: 0.8, fontSize: 8, padding: 2, textAlign: 'right' }}>${Number(item.precioTotal).toFixed(2)}</Text>
            </View>
          ))}
        </View>

        {/* RESUMEN DE TOTALES */}
        <View style={styles.resumenBox}>
          <Text style={styles.resumenTitle}>RESUMEN</Text>
          <View style={styles.resumenRow}>
            <Text>Subtotal:</Text>
            <Text>${Number(data.subtotal).toFixed(2)}</Text>
          </View>
          <View style={styles.resumenRow}>
            <Text>IVA (15%):</Text>
            <Text>${Number(data.iva).toFixed(2)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>TOTAL:</Text>
            <Text>${Number(data.total).toFixed(2)}</Text>
          </View>
        </View>

        {/* NOTA IMPORTANTE - Solo si tiene contenido */}
        {data.notaAviso && data.notaAviso.trim() && (
          <View style={styles.avisoBox}>
            <Text style={styles.avisoTitle}>NOTA IMPORTANTE:</Text>
            <Text style={styles.avisoText}>{data.notaAviso}</Text>
          </View>
        )}

        {/* FIRMAS */}
        <View style={styles.firmas} wrap={false}>
          <View style={styles.firmaBox}>
            <View style={styles.firmaLinea} />
            <Text style={styles.firmaLabel}>FIRMA DEL CLIENTE</Text>
            <Text style={styles.firmaSub}>CI: {data.cliente?.ruc || ''}</Text>
          </View>
          <View style={styles.firmaBox}>
            <View style={styles.firmaLinea} />
            <Text style={styles.firmaLabel}>AUTORIZADO POR</Text>
            <Text style={styles.firmaSub}>{data.entidad?.propietario || ''}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
