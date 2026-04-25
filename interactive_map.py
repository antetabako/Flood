#!/usr/bin/env python3
"""
Interactive Flood Map using Folium
Shows flooded areas if water level is at Hannover's elevation (55m)
"""

import folium
from folium import plugins
import numpy as np
import json

# Hannover elevation and coordinates
HANNOVER_ELEVATION = 55
HANNOVER_COORDS = (52.3759, 9.7315)  # (lat, lon) for folium

# Major cities with their coordinates (lat, lon) and elevation
major_cities = {
    'Hannover': (52.3759, 9.7315, 55),
    'Hamburg': (53.55, 10.0, 10),
    'Bremen': (53.07, 8.8, 5),
    'Berlin': (52.52, 13.4, 35),
    'Amsterdam': (52.37, 4.9, 2),
    'Rotterdam': (51.93, 4.47, 2),
    'Antwerp': (51.22, 4.4, 3),
    'Brussels': (50.85, 4.35, 65),
    'Paris': (48.85, 2.35, 35),
    'Copenhagen': (55.68, 12.57, 5),
    'London': (51.5, -0.13, 5),
    'Dublin': (53.33, -6.26, 10),
}

# Countries with approximate flood zones (lat, lon, elevation)
flood_zones = {
    'Netherlands': {
        'coords': [(51.5, 3.0), (52.0, 3.5), (53.0, 5.0), (53.5, 7.5), (52.5, 8.0), (51.0, 6.0)],
        'elevation': 0,
        'color': '#2E75B6',
        'risk': 'Visoko'
    },
    'Belgium': {
        'coords': [(49.5, 2.5), (50.0, 2.5), (51.5, 6.5), (51.0, 5.5), (50.5, 4.5)],
        'elevation': 10,
        'color': '#1F4E78',
        'risk': 'Umjereno'
    },
    'Northern France': {
        'coords': [(49.0, 0.0), (50.0, 2.0), (51.0, 2.0), (50.5, 1.0)],
        'elevation': 15,
        'color': '#4472C4',
        'risk': 'Umjereno'
    },
    'Germany (North)': {
        'coords': [(51.0, 5.0), (54.5, 8.0), (55.0, 15.0), (53.0, 16.0), (52.0, 14.0)],
        'elevation': 12,
        'color': '#2E5C8A',
        'risk': 'Visoko'
    },
    'Denmark': {
        'coords': [(54.5, 8.0), (57.5, 15.0), (57.0, 12.0), (55.0, 9.0)],
        'elevation': 5,
        'color': '#366092',
        'risk': 'Kritično'
    },
    'England': {
        'coords': [(50.0, -4.0), (53.0, -2.0), (55.0, 0.5), (52.0, -1.0)],
        'elevation': 10,
        'color': '#4A90E2',
        'risk': 'Kritično'
    },
    'Ireland': {
        'coords': [(51.0, -10.0), (55.0, -6.0), (54.0, -5.5), (52.0, -7.0)],
        'elevation': 5,
        'color': '#5B9BD5',
        'risk': 'Kritično'
    },
}

def create_interactive_map():
    """Create interactive flood map using Folium"""

    # Create base map centered on Hannover
    m = folium.Map(
        location=HANNOVER_COORDS,
        zoom_start=6,
        tiles='OpenStreetMap'
    )

    # Add different tile layers
    folium.TileLayer('CartoDB positron', name='Light Map').add_to(m)
    folium.TileLayer('CartoDB voyager', name='Detailed Map').add_to(m)

    # Add feature groups for layers
    flood_layer = folium.FeatureGroup(name='🌊 Poplavljena Područja', show=True)
    cities_layer = folium.FeatureGroup(name='🏙️ Gradovi', show=True)
    high_risk_layer = folium.FeatureGroup(name='⚠️ Visoko Rizična Područja', show=True)

    # Add flood zones
    for zone_name, zone_data in flood_zones.items():
        elevation = zone_data['elevation']
        water_rise = HANNOVER_ELEVATION - elevation
        risk_level = zone_data['risk']

        # Create polygon for the flood zone
        coords = zone_data['coords']

        # Color intensity based on water rise
        if water_rise > 40:
            color = '#B71C1C'  # Dark red - critical
            opacity = 0.7
        elif water_rise > 30:
            color = '#E65100'  # Dark orange - high
            opacity = 0.6
        elif water_rise > 20:
            color = '#F57C00'  # Orange - moderate
            opacity = 0.5
        else:
            color = '#689F38'  # Green - low
            opacity = 0.4

        # Create popup info
        popup_text = f"""
        <b>{zone_name}</b><br>
        Porast vode: <b>+{water_rise}m</b><br>
        Nadmorska v.: {elevation}m<br>
        Stupanj rizika: <b>{risk_level}</b>
        """

        # Add polygon
        folium.Polygon(
            locations=coords,
            color=color,
            fill=True,
            fillColor=color,
            fillOpacity=opacity,
            weight=2,
            popup=folium.Popup(popup_text, max_width=300),
            tooltip=f"{zone_name}: +{water_rise}m",
            name='Flood Zone'
        ).add_to(flood_layer)

        # Add circle marker at center for emphasis
        center_lat = np.mean([c[0] for c in coords])
        center_lon = np.mean([c[1] for c in coords])

        radius = int(water_rise) * 1000  # Radius proportional to water rise
        folium.Circle(
            location=(center_lat, center_lon),
            radius=radius,
            color=color,
            fill=True,
            fillColor=color,
            fillOpacity=0.3,
            weight=2,
            popup=f"{zone_name}: +{water_rise}m porasta vode",
        ).add_to(flood_layer)

    # Add cities
    for city_name, (lat, lon, elevation) in major_cities.items():
        water_rise = HANNOVER_ELEVATION - elevation

        if city_name == 'Hannover':
            # Reference city - special marker
            folium.Marker(
                location=(lat, lon),
                popup=f"""
                <b>{city_name}</b><br>
                <span style="color: red; font-weight: bold;">REFERENTNA TOČKA</span><br>
                Nadmorska v.: {elevation}m<br>
                Status: Početna razina vode
                """,
                tooltip=f"{city_name} - Referentna točka (55m)",
                icon=folium.Icon(color='red', icon='star', prefix='fa'),
            ).add_to(cities_layer)
        elif water_rise > 0:
            # Will be flooded
            folium.Marker(
                location=(lat, lon),
                popup=f"""
                <b>{city_name}</b><br>
                <span style="color: red;">🔴 BIT ĆE POPLAVLJEN</span><br>
                Porast vode: <b>+{water_rise}m</b><br>
                Nadmorska v.: {elevation}m
                """,
                tooltip=f"{city_name} - Poplavljen (+{water_rise}m)",
                icon=folium.Icon(color='red', icon='exclamation', prefix='fa'),
            ).add_to(cities_layer)
        else:
            # Safe city
            folium.Marker(
                location=(lat, lon),
                popup=f"""
                <b>{city_name}</b><br>
                <span style="color: green;">🟢 SIGURAN</span><br>
                Nadmorska v.: {elevation}m<br>
                Razlika: {abs(water_rise)}m iznad vode
                """,
                tooltip=f"{city_name} - Siguran",
                icon=folium.Icon(color='green', icon='check', prefix='fa'),
            ).add_to(cities_layer)

    # Add Hannover circle showing reference zone
    folium.Circle(
        location=HANNOVER_COORDS,
        radius=50000,  # 50km radius
        color='yellow',
        fill=True,
        fillColor='yellow',
        fillOpacity=0.1,
        weight=3,
        popup='Hannover referentna zona (50km)',
        lineDash=[5, 5],  # Dashed line
    ).add_to(high_risk_layer)

    # Add high-risk zone highlight
    high_risk_coords = [
        (54.0, 3.0),
        (55.0, 8.0),
        (54.0, 15.0),
        (51.0, 14.0),
        (50.0, 8.0),
    ]
    folium.Polygon(
        locations=high_risk_coords,
        color='#D32F2F',
        fill=False,
        weight=3,
        popup='Zona kritičnog rizika',
        lineDash=[5, 5],
        opacity=0.8,
    ).add_to(high_risk_layer)

    # Add all layers to map
    flood_layer.add_to(m)
    cities_layer.add_to(m)
    high_risk_layer.add_to(m)

    # Add layer control
    folium.LayerControl(position='topright', collapsed=False).add_to(m)

    # Add a minimap
    minimap = plugins.MiniMap(toggle_display=True)
    m.add_child(minimap)

    # Add fullscreen button
    plugins.Fullscreen(position='topright').add_to(m)

    # Add measurement tool
    plugins.MeasureControl(position='bottomleft').add_to(m)

    # Add legend
    legend_html = '''
    <div style="position: fixed;
                bottom: 50px; left: 50px; width: 350px; height: auto;
                background-color: white; border:2px solid grey; z-index:9999;
                font-size:14px; padding: 15px; border-radius: 8px; box-shadow: 0 0 15px rgba(0,0,0,0.2);">

        <h4 style="margin-top: 0; margin-bottom: 10px;">🌊 LEGENDA POPLAVE</h4>

        <p><b>Hannover (referentna točka): 55m</b></p>

        <p style="margin-bottom: 5px;"><b>Stupnjevi rizika:</b></p>
        <div style="background: #B71C1C; color: white; padding: 5px; margin: 3px 0; border-radius: 3px;">
            🔴 <b>Kritično (>40m)</b> - Irska, Danska, Engleska
        </div>
        <div style="background: #E65100; color: white; padding: 5px; margin: 3px 0; border-radius: 3px;">
            🟠 <b>Visoko (30-40m)</b> - Francuska, Njemačka
        </div>
        <div style="background: #F57C00; color: white; padding: 5px; margin: 3px 0; border-radius: 3px;">
            🟡 <b>Umjereno (20-30m)</b> - Belgija, Holandija
        </div>

        <p style="margin-top: 10px; margin-bottom: 5px;"><b>Markeri:</b></p>
        <p style="margin: 5px 0;">⭐ <b>Crvena zvijezda</b> = Hannover (referenca)</p>
        <p style="margin: 5px 0;">🔴 <b>Crveni marker</b> = Grad koji će biti poplavljen</p>
        <p style="margin: 5px 0;">🟢 <b>Zeleni marker</b> = Siguran grad</p>

        <p style="margin-top: 10px; font-size: 12px; color: #666;">
            Krugovi = Zone poplave s polumjerom proporcionalno visini vode
        </p>
    </div>
    '''
    m.get_root().html.add_child(folium.Element(legend_html))

    # Save map
    map_path = '/home/user/Flood/interactive_flood_map.html'
    m.save(map_path)
    print(f"✓ Interaktivna mapa je kreirana: {map_path}")

    return m

def create_heat_map():
    """Create a heatmap version showing flood intensity"""

    m = folium.Map(
        location=HANNOVER_COORDS,
        zoom_start=6,
        tiles='CartoDB positron'
    )

    # Create heat data - points with intensity based on water rise
    heat_data = []

    for zone_name, zone_data in flood_zones.items():
        elevation = zone_data['elevation']
        water_rise = HANNOVER_ELEVATION - elevation

        # Create multiple points for the heat
        coords = zone_data['coords']
        for lat, lon in coords:
            # Intensity from 0-1, normalized to water rise
            intensity = min(water_rise / 50.0, 1.0)
            heat_data.append([lat, lon, intensity])

    # Add cities to heat data
    for city_name, (lat, lon, elevation) in major_cities.items():
        water_rise = HANNOVER_ELEVATION - elevation
        if water_rise > 0:
            intensity = min(water_rise / 50.0, 1.0)
            heat_data.append([lat, lon, intensity])

    # Add heatmap
    plugins.HeatMap(
        heat_data,
        name='Heatmap Rizika',
        radius=40,
        blur=15,
        max_zoom=1,
    ).add_to(m)

    # Add city markers on top
    cities_layer = folium.FeatureGroup(name='🏙️ Gradovi', show=True)
    for city_name, (lat, lon, elevation) in major_cities.items():
        water_rise = HANNOVER_ELEVATION - elevation

        if city_name == 'Hannover':
            icon_color = 'red'
            icon = 'star'
        elif water_rise > 0:
            icon_color = 'red'
            icon = 'exclamation'
        else:
            icon_color = 'green'
            icon = 'check'

        folium.Marker(
            location=(lat, lon),
            popup=f"{city_name} - Porast vode: +{water_rise}m",
            icon=folium.Icon(color=icon_color, icon=icon, prefix='fa'),
        ).add_to(cities_layer)

    cities_layer.add_to(m)
    folium.LayerControl().add_to(m)

    # Save map
    map_path = '/home/user/Flood/heatmap_flood.html'
    m.save(map_path)
    print(f"✓ Heatmap je kreiran: {map_path}")

    return m

if __name__ == '__main__':
    print("Kreiram interaktivnu mapu poplave...\n")

    try:
        create_interactive_map()
        print("\nKreiram heatmap verziju...\n")
        create_heat_map()

        print("\n" + "="*70)
        print("INTERAKTIVNE MAPE KREIRANE!")
        print("="*70)
        print("\nDatoteke:")
        print("  1. interactive_flood_map.html - Detaljne zone poplave s markerima")
        print("  2. heatmap_flood.html - Heatmap vizualizacija rizika\n")

        print("Za pregled:")
        print("  Na lokalnom računalu: python3 -m http.server 8000")
        print("  Pa otvori: http://localhost:8000/interactive_flood_map.html\n")

    except Exception as e:
        print(f"Greška: {e}")
        import traceback
        traceback.print_exc()
