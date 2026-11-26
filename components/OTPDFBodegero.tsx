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
  tableBox: {
    border: '1pt solid #bbb',
    borderRadius: 3,
    padding: 0,
    marginBottom: 6
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#2980B9',
    color: '#fff',
  },
  tableHeaderCell: {
    fontWeight: 'bold',
    fontSize: 9,
    padding: 3,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottom: '1pt solid #eee'
  },
  tableCell: {
    fontSize: 8,
    padding: 2,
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
  firmas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  firmaBox: {
    width: '30%',
    alignItems: 'center',
  },
  firmaLinea: {
    borderTop: '1pt solid #888',
    width: '100%',
    marginTop: 40,
    marginBottom: 4,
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

export function OTPDFBodegero({ data }: { data: any }) {
  const fmt = (n: any) => `$${Number(n || 0).toFixed(2)}`;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* CABECERA DE EMPRESA */}
        <View style={[styles.section, { alignItems: 'center', borderBottom: '1pt solid #bbb', paddingBottom: 4, marginBottom: 6 }]}>
          {data.entidad?.logo && (
            <Image src={data.entidad.logo} style={{ height: 40, marginBottom: 2 }} />
          )}
          <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 2 }}>{data.empresa || 'EUROMAN'}</Text>
          <Text style={{ fontSize: 8, color: '#444' }}>{data.entidad?.direccion || ''}</Text>
          <Text style={{ fontSize: 8, color: '#444' }}>Tel: {data.entidad?.telefono || ''} | Email: {data.entidad?.email || ''}</Text>
        </View>

        {/* TÍTULO Y DATOS DE ORDEN DE TRABAJO */}
        <View style={[styles.section, { alignItems: 'center', marginBottom: 6 }]}>
          <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 2 }}>ORDEN DE TRABAJO</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
            <Text style={{ fontSize: 9 }}>Nº: <Text style={{ fontFamily: 'Courier', fontSize: 11, color: '#c0392b', fontWeight: 'bold' }}>{data.numero}</Text></Text>
            <Text style={{ fontSize: 9, marginLeft: 12 }}>Ingreso: {data.fecha_ingreso ? new Date(data.fecha_ingreso).toLocaleDateString('es-EC') : ''}</Text>
            {data.fecha_salida && <Text style={{ fontSize: 9, marginLeft: 12 }}>Salida: {new Date(data.fecha_salida).toLocaleDateString('es-EC')}</Text>}
          </View>
        </View>

        {/* DATOS DE CLIENTE Y VEHÍCULO */}
        <View style={[styles.section, { flexDirection: 'row', gap: 8 }]}>
          {/* Cliente */}
          <View style={{ flex: 1, border: '1pt solid #bbb', borderRadius: 3, padding: 5, marginRight: 4 }}>
            <Text style={{ fontWeight: 'bold', color: '#2980B9', marginBottom: 2, fontSize: 9, backgroundColor: '#D6EAF8', padding: 2 }}>CLIENTE</Text>
            <Text style={{ fontSize: 8 }}>Nombre: {data.cliente?.nombre || ''}</Text>
            <Text style={{ fontSize: 8 }}>C.I./RUC: {data.cliente?.ruc || ''}</Text>
            <Text style={{ fontSize: 8 }}>Dirección: {data.cliente?.direccion || ''}</Text>
            <Text style={{ fontSize: 8 }}>Teléfono: {data.cliente?.telefono || ''}</Text>
            <Text style={{ fontSize: 8 }}>Email: {data.cliente?.email || ''}</Text>
          </View>
          {/* Vehículo */}
          <View style={{ flex: 1, border: '1pt solid #bbb', borderRadius: 3, padding: 5 }}>
            <Text style={{ fontWeight: 'bold', color: '#2980B9', marginBottom: 2, fontSize: 9, backgroundColor: '#D6EAF8', padding: 2 }}>VEHÍCULO</Text>
            <Text style={{ fontSize: 8 }}>Modelo: {data.vehiculo?.marca || ''} {data.vehiculo?.modelo || ''}</Text>
            <Text style={{ fontSize: 8 }}>Año: {data.vehiculo?.anio || ''}</Text>
            <Text style={{ fontSize: 8 }}>Unidad Nº (Placa): {data.vehiculo?.placa || ''}</Text>
            <Text style={{ fontSize: 8 }}>Chasis/VIN: {data.vehiculo?.chasis || data.vehiculo?.numero_chasis || data.vehiculo?.vin || ''}</Text>
            <Text style={{ fontSize: 8 }}>Kilometraje: {data.kilometraje || ''} km</Text>
            <Text style={{ fontSize: 8 }}>Factura/N.E. Nº: {data.factura_ne_nro || ''}</Text>
          </View>
        </View>

        {/* DETALLE DE TRABAJO */}
        <Text style={{ fontWeight: 'bold', fontSize: 9, color: '#fff', backgroundColor: '#2980B9', padding: 3, marginTop: 4 }}>DETALLE DE TRABAJO</Text>
        <View style={styles.tableBox}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableHeaderCell, { flex: 0.8, textAlign: 'center' }]}>Cant.</Text>
            <Text style={[styles.tableHeaderCell, { flex: 4 }]}>Descripción</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1, textAlign: 'right' }]}>Valor</Text>
          </View>
          {data.itemsTrabajo?.length > 0 ? data.itemsTrabajo.map((item: any, idx: number) => (
            <View key={idx} style={styles.tableRow} wrap={false}>
              <Text style={[styles.tableCell, { flex: 0.8, textAlign: 'center' }]}>{item.cantidad}</Text>
              <Text style={[styles.tableCell, { flex: 4 }]}>{item.descripcion}</Text>
              <Text style={[styles.tableCell, { flex: 1, textAlign: 'right', fontFamily: 'Courier', fontWeight: 'bold' }]}>{fmt(item.cantidad * item.precio_unitario)}</Text>
            </View>
          )) : (
            <View style={styles.tableRow} wrap={false}>
              <Text style={[styles.tableCell, { flex: 1, textAlign: 'center', color: '#888', fontStyle: 'italic', padding: 4 }]}>Sin detalle de trabajo registrado</Text>
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 }}>
          <View style={{ width: 160 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottom: '1pt solid #ccc', paddingBottom: 2 }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold' }}>SUBTOTAL TRABAJO:</Text>
              <Text style={{ fontSize: 9, fontFamily: 'Courier' }}>{fmt(data.subtotal_trabajo)}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottom: '1pt solid #ccc', paddingBottom: 2, paddingTop: 2 }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold' }}>IVA (15%):</Text>
              <Text style={{ fontSize: 9, fontFamily: 'Courier' }}>{fmt(data.subtotal_trabajo * 0.15)}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2 }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold', color: '#2980B9' }}>TOTAL TRABAJO:</Text>
              <Text style={{ fontSize: 9, fontFamily: 'Courier', fontWeight: 'bold' }}>{fmt(data.subtotal_trabajo * 1.15)}</Text>
            </View>
          </View>
        </View>

        {/* REPUESTOS UTILIZADOS */}
        <Text style={{ fontWeight: 'bold', fontSize: 9, color: '#fff', backgroundColor: '#2980B9', padding: 3 }}>REPUESTOS UTILIZADOS</Text>
        <View style={styles.tableBox}>
          <View style={[styles.tableHeader, { backgroundColor: '#f1f3f4', color: '#333' }]} fixed>
            <Text style={[styles.tableHeaderCell, { flex: 0.8, textAlign: 'center' }]}>Cant.</Text>
            <Text style={[styles.tableHeaderCell, { flex: 3.2 }]}>Descripción</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Código</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1, textAlign: 'right' }]}>Valor</Text>
          </View>
          {data.itemsRepuestos?.length > 0 ? data.itemsRepuestos.map((item: any, idx: number) => (
            <View key={idx} style={styles.tableRow} wrap={false}>
              <Text style={[styles.tableCell, { flex: 0.8, textAlign: 'center' }]}>{item.cantidad}</Text>
              <Text style={[styles.tableCell, { flex: 3.2 }]}>{item.descripcion}</Text>
              <Text style={[styles.tableCell, { flex: 1, fontFamily: 'Courier', color: '#555' }]}>{item.codigo || '-'}</Text>
              <Text style={[styles.tableCell, { flex: 1, textAlign: 'right', fontFamily: 'Courier', fontWeight: 'bold' }]}>{fmt(item.cantidad * item.precio_unitario)}</Text>
            </View>
          )) : (
            <View style={styles.tableRow} wrap={false}>
              <Text style={[styles.tableCell, { flex: 1, textAlign: 'center', color: '#888', fontStyle: 'italic', padding: 4 }]}>Sin repuestos registrados</Text>
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 4 }}>
            <Text style={{ fontSize: 7, color: '#888' }}>IMPRESO POR: {data.empresa || 'EUROMAN'} SYSTEM</Text>
            <Text style={{ fontSize: 7, color: '#888' }}>Generado: {new Date().toLocaleDateString('es-EC')}</Text>
          </View>
          <View style={{ width: 220 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#D6EAF8', padding: 3, borderBottom: '1pt solid #ccc' }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold', color: '#2980B9' }}>TOTAL REPUESTOS:</Text>
              <Text style={{ fontSize: 9, fontFamily: 'Courier', fontWeight: 'bold' }}>{fmt(data.subtotal_repuestos)}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#2980B9', padding: 4 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#fff' }}>TOTAL GENERAL:</Text>
              <Text style={{ fontSize: 11, fontFamily: 'Courier', fontWeight: 'bold', color: '#fff' }}>{fmt(data.total)}</Text>
            </View>
          </View>
        </View>

        {/* TRABAJOS PENDIENTES */}
        {data.trabajos_pendientes && data.trabajos_pendientes.trim() !== '' && (
          <View style={{ border: '1pt solid #bbb', marginBottom: 12 }}>
            <Text style={{ fontWeight: 'bold', fontSize: 9, color: '#fff', backgroundColor: '#2980B9', padding: 3 }}>TRABAJOS Y/O REPUESTOS PENDIENTES</Text>
            <Text style={{ fontSize: 8, fontStyle: 'italic', padding: 4, color: '#444' }}>{data.trabajos_pendientes}</Text>
          </View>
        )}

        {/* AVISO LEGAL */}
        <View style={{ backgroundColor: '#f8f9fa', border: '1pt solid #bbb', padding: 4, marginBottom: 16 }}>
          <Text style={{ fontSize: 7, fontWeight: 'bold', color: '#444', lineHeight: 1.3 }}>
            EL PRESENTE DOCUMENTO ES CONSTANCIA DE HABER RECIBIDO LOS SERVICIOS TÉCNICOS, DE TAL FORMA ESTOS ESTÁN VERIFICADOS Y FUERON AUTORIZADOS POR EL REPRESENTANTE O EL CLIENTE, COMO TAL SE COMPROMETE A CANCELAR LOS VALORES GENERADOS.
          </Text>
        </View>

        {/* FIRMAS */}
        <View style={styles.firmas} wrap={false}>
          <View style={styles.firmaBox}>
            <View style={styles.firmaLinea} />
            <Text style={styles.firmaLabel}>REPRESENTANTE AUTORIZADO</Text>
          </View>
          <View style={styles.firmaBox}>
            <View style={styles.firmaLinea} />
            <Text style={styles.firmaLabel}>TÉCNICO TALLER {data.empresa || 'EUROMAN'}</Text>
          </View>
          <View style={styles.firmaBox}>
            <View style={styles.firmaLinea} />
            <Text style={styles.firmaLabel}>MECÁNICO RESPONSABLE</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
