(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KB_ONTOLOGY = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    version: '1.0 (2026-12-22)',

    classes: [
      { id: 'Airport', sub: ['InternationalAirport', 'DomesticAirport'] },
      { id: 'Journey', sub: ['Departure', 'Arrival', 'Transit', 'Domestic', 'DomIntlConnection'] },
      { id: 'Procedure', sub: ['CheckIn', 'Security', 'ImmigrationExit', 'ImmigrationEntry', 'BaggageClaim', 'Customs', 'Biosecurity', 'TerminalTransfer', 'RemainAirside', 'Boarding'] },
      { id: 'Document', sub: ['Passport', 'Visa', 'ArrivalCard', 'EntryAuthorization'] },
      { id: 'Item', sub: ['LiquidContainer', 'FoodItem'] },
      { id: 'Country', sub: [] },
      { id: 'Terminal', sub: [] },
      { id: 'Passenger', sub: [] },
      { id: 'Rule', sub: [] },
      { id: 'Source', sub: [] }
    ],

    // Properti (relasi) utama
    properties: [
      { id: 'locatedIn', domain: 'Airport', range: 'Country' },
      { id: 'hasTerminal', domain: 'Airport', range: 'Terminal' },
      { id: 'airportType', domain: 'Airport', range: 'InternationalAirport | DomesticAirport' },
      { id: 'leg', domain: 'Airport', range: 'Airport' },
      { id: 'legType', domain: 'Airport x Airport', range: 'domestic | international' },
      { id: 'role', domain: 'Airport', range: 'origin | transit | destination' },
      { id: 'phase', domain: 'Airport', range: 'Journey phase' },
      { id: 'step', domain: 'Airport', range: 'Procedure' },
      { id: 'doc', domain: 'Airport', range: 'Document' },
      { id: 'precedes', domain: 'Procedure', range: 'Procedure' },
      { id: 'hasSource', domain: 'Rule', range: 'Source' }
    ],

    countries: {
      ID: { name: 'Indonesia' },
      SG: { name: 'Singapore' },
      MY: { name: 'Malaysia' },
      TH: { name: 'Thailand' },
      HK: { name: 'Hong Kong (SAR)' },
      JP: { name: 'Japan' },
      KR: { name: 'South Korea' },
      AU: { name: 'Australia' }
    },

    airports: [
      { code: 'CGK', icao: 'WIII', name: 'Soekarno-Hatta', city: 'Jakarta', country: 'ID', type: 'InternationalAirport', terminals: ['T1', 'T2', 'T3'] },
      { code: 'SUB', icao: 'WARR', name: 'Juanda', city: 'Surabaya', country: 'ID', type: 'DomesticAirport' },
      { code: 'DPS', icao: 'WADD', name: 'I Gusti Ngurah Rai', city: 'Bali', country: 'ID', type: 'DomesticAirport' },
      { code: 'SIN', icao: 'WSSS', name: 'Changi', city: 'Singapore', country: 'SG', type: 'InternationalAirport' },
      { code: 'KUL', icao: 'WMKK', name: 'Kuala Lumpur International', city: 'Kuala Lumpur', country: 'MY', type: 'InternationalAirport' },
      { code: 'BKK', icao: 'VTBS', name: 'Suvarnabhumi', city: 'Bangkok', country: 'TH', type: 'InternationalAirport' },
      { code: 'HKG', icao: 'VHHH', name: 'Hong Kong International', city: 'Hong Kong', country: 'HK', type: 'InternationalAirport' },
      { code: 'HND', icao: 'RJTT', name: 'Haneda', city: 'Tokyo', country: 'JP', type: 'InternationalAirport' },
      { code: 'ICN', icao: 'RKSI', name: 'Incheon International', city: 'Seoul', country: 'KR', type: 'InternationalAirport' },
      { code: 'SYD', icao: 'YSSY', name: 'Kingsford Smith', city: 'Sydney', country: 'AU', type: 'InternationalAirport' },
      { code: 'MEL', icao: 'YMML', name: 'Tullamarine', city: 'Melbourne', country: 'AU', type: 'InternationalAirport' }
    ],

    procedures: [
      { id: 'CheckIn', label: 'Check in and drop bags', desc: 'Airline counter or kiosk.' },
      { id: 'Security', label: 'Security screening', desc: 'Rules on liquids and carry-on items apply.' },
      { id: 'ImmigrationExit', label: 'Departure immigration', desc: 'Passport check before leaving the country.' },
      { id: 'Boarding', label: 'Go to gate and board', desc: 'Check the gate number on the airport screens.' },
      { id: 'ImmigrationEntry', label: 'Arrival immigration', desc: 'Show your passport and entry documents.' },
      { id: 'BaggageClaim', label: 'Collect baggage', desc: 'Collect checked bags if they are not tagged to your final destination.' },
      { id: 'Customs', label: 'Customs', desc: 'Declare goods where required.' },
      { id: 'Biosecurity', label: 'Quarantine (biosecurity) check', desc: 'Declare food, animal products and plant material.' },
      { id: 'TerminalTransfer', label: 'Change terminal if needed', desc: 'The departure terminal depends on the airline.' },
      { id: 'RemainAirside', label: 'Stay in the transit area', desc: 'No immigration; follow the signs to your gate.' }
    ],

    // Urutan antar prosedur (relasi precedes)
    precedes: [
      ['ImmigrationEntry', 'BaggageClaim'],
      ['BaggageClaim', 'Customs'],
      ['Customs', 'Biosecurity'],
      ['Biosecurity', 'TerminalTransfer'],
      ['TerminalTransfer', 'CheckIn'],
      ['CheckIn', 'Security'],
      ['Security', 'ImmigrationExit'],
      ['ImmigrationExit', 'Boarding'],
      ['RemainAirside', 'Security']
    ],

    documents: {
      Passport6M: { label: 'Passport valid for at least 6 months', kind: 'passport' },
      VisaFree: { label: 'Visa-free entry', kind: 'basis' },
      Visa: { label: 'Visa', kind: 'visa' },
      SGAC: { label: 'SG Arrival Card (SGAC)', kind: 'arrival-card' },
      MDAC: { label: 'Malaysia Digital Arrival Card (MDAC)', kind: 'arrival-card' },
      TDAC: { label: 'Thailand Digital Arrival Card (TDAC)', kind: 'arrival-card' },
      JAVES: { label: 'JAVES e-passport registration', kind: 'authorization' },
      VisitJapanWeb: { label: 'Visit Japan Web', kind: 'arrival-card' },
      KRGroup: { label: 'Registered tour group (group visa waiver)', kind: 'authorization' },
      KRArrival: { label: 'e-Arrival Card Korea', kind: 'arrival-card' },
      IPC: { label: 'Incoming Passenger Card (IPC)', kind: 'arrival-card' },
      TransitAU: { label: 'Australian transit visa (subclass 771) or TWOV eligibility', kind: 'visa' }
    }
  };
});

;
