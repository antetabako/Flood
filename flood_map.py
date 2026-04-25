#!/usr/bin/env python3
"""
Flood Map Visualization for Northern Germany
Shows flooded areas if water level is at Hannover's elevation
"""

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import Rectangle
import cartopy.crs as ccrs
import cartopy.feature as cfeature
from cartopy.feature import ShapelyFeature
import geopandas as gpd
from rasterio.plot import show
import warnings
warnings.filterwarnings('ignore')

# Hannover elevation in meters
HANNOVER_ELEVATION = 55  # approximately 55m above sea level
HANNOVER_COORDS = (9.7315, 52.3759)  # longitude, latitude

# Define regions and their water level info
regions = {
    'England': {'color': '#4A90E2', 'elevation': 10},
    'Ireland': {'color': '#5B9BD5', 'elevation': 5},
    'Netherlands': {'color': '#2E75B6', 'elevation': 0},
    'Belgium': {'color': '#1F4E78', 'elevation': 10},
    'France': {'color': '#4472C4', 'elevation': 15},
    'Denmark': {'color': '#366092', 'elevation': 5},
    'Germany': {'color': '#2E5C8A', 'elevation': 12},
}

# Major cities with their coordinates (lon, lat)
major_cities = {
    'Hannover': (9.7315, 52.3759, 55),      # Reference city
    'Hamburg': (10.0, 53.55, 10),
    'Bremen': (8.8, 53.07, 5),
    'Berlin': (13.4, 52.52, 35),
    'Amsterdam': (4.9, 52.37, 2),
    'Rotterdam': (4.47, 51.93, 2),
    'Antwerp': (4.4, 51.22, 3),
    'Brussels': (4.35, 50.85, 65),
    'Paris': (2.35, 48.85, 35),
    'Copenhagen': (12.57, 55.68, 5),
    'London': (-0.13, 51.5, 5),
    'Dublin': (-6.26, 53.33, 10),
}

def create_flood_map():
    """Create flood map visualization for Northern Germany"""

    # Create figure with Plate Carée projection
    fig = plt.figure(figsize=(16, 12))
    ax = fig.add_subplot(1, 1, 1, projection=ccrs.PlateCarree())

    # Set extent: Northern Germany and surrounding countries
    # lon_min, lon_max, lat_min, lat_max
    ax.set_extent([-4, 20, 47, 58], crs=ccrs.PlateCarree())

    # Add coastlines and borders
    ax.coastlines(resolution='50m', linewidth=1.5, color='black')
    ax.add_feature(cfeature.BORDERS, linewidth=1.5, edgecolor='black')
    ax.add_feature(cfeature.LAND, facecolor='#F0E68C', alpha=0.7)
    ax.add_feature(cfeature.OCEAN, facecolor='#E0F2F7', alpha=0.3)

    # Define approximate bounding boxes for regions
    regions_bounds = {
        'England': ((-6, 2), (50, 56)),
        'Ireland': ((-11, -5), (51, 55.5)),
        'Netherlands': ((3, 8), (50.5, 53.5)),
        'Belgium': ((2, 6.5), (49.5, 51.5)),
        'France': ((-5, 8), (42, 51)),
        'Denmark': ((8, 16), (54.5, 57.5)),
        'Germany': ((5, 16), (47, 55.5)),
    }

    # Plot flood levels for each region
    for region, bounds in regions_bounds.items():
        (lon_min, lon_max), (lat_min, lat_max) = bounds

        # Create grid for water level visualization
        lons = np.linspace(lon_min, lon_max, 50)
        lats = np.linspace(lat_min, lat_max, 50)

        # Simulate elevation with gradient
        center_lon = (lon_min + lon_max) / 2
        center_lat = (lat_min + lat_max) / 2

        lon_grid, lat_grid = np.meshgrid(lons, lats)

        # Create elevation model - higher towards east and north generally
        elevation = np.ones_like(lon_grid) * regions[region]['elevation']

        # Add some variation
        elevation += 5 * np.sin((lon_grid - lon_min) / (lon_max - lon_min) * np.pi)
        elevation += 3 * np.sin((lat_grid - lat_min) / (lat_max - lat_min) * np.pi)

        # Create flood mask (areas below Hannover elevation)
        flooded = elevation < HANNOVER_ELEVATION

        # Plot flooded areas with transparency
        if np.any(flooded):
            ax.contourf(lons, lats, flooded.astype(float),
                       levels=[0.5, 1.5],
                       colors=[regions[region]['color']],
                       alpha=0.6,
                       transform=ccrs.PlateCarree())

    # Add city markers
    for city, (lon, lat, elevation) in major_cities.items():
        if city == 'Hannover':
            # Reference city - special marker
            ax.plot(lon, lat, 'r*', markersize=25, transform=ccrs.PlateCarree(),
                   zorder=6)
            ax.text(lon + 0.3, lat + 0.3, city, fontsize=9, fontweight='bold',
                   color='red', transform=ccrs.PlateCarree(),
                   bbox=dict(boxstyle='round,pad=0.3', facecolor='yellow', alpha=0.8))
        else:
            # Other cities
            # Check if city will be flooded
            water_rise = HANNOVER_ELEVATION - elevation
            if water_rise > 0:
                # Will be flooded - red marker
                ax.plot(lon, lat, 'o', color='red', markersize=8,
                       transform=ccrs.PlateCarree(), zorder=5, alpha=0.7)
            else:
                # Safe - green marker
                ax.plot(lon, lat, 'o', color='green', markersize=8,
                       transform=ccrs.PlateCarree(), zorder=5, alpha=0.7)

            ax.text(lon + 0.2, lat + 0.15, city, fontsize=7,
                   transform=ccrs.PlateCarree(),
                   bbox=dict(boxstyle='round,pad=0.2', facecolor='white',
                            alpha=0.75, edgecolor='black', linewidth=0.5))

    # Add gridlines
    gl = ax.gridlines(draw_labels=True, linewidth=0.5, color='gray',
                      alpha=0.3, linestyle='--')
    gl.top_labels = False
    gl.right_labels = False

    # Create legend
    legend_elements = [
        mpatches.Patch(facecolor='#2E75B6', alpha=0.6, label='Poplavljena područja'),
        mpatches.Patch(facecolor='#F0E68C', alpha=0.7, label='Kopnena područja'),
        mpatches.Patch(facecolor='#E0F2F7', alpha=0.3, label='Voda'),
        mpatches.Circle((0, 0), 0.1, color='red', label='Grad - će biti poplavljen'),
        mpatches.Circle((0, 0), 0.1, color='green', label='Grad - siguran'),
    ]

    # Add region water level info in text box
    info_text = "Razine vode po državama (ako se voda podigne na razinu Hannovera - 55m):\n"
    info_text += "─" * 60 + "\n"

    for region, info in regions.items():
        elevation_diff = HANNOVER_ELEVATION - info['elevation']
        info_text += f"{region:15} - Trenutna razina: {info['elevation']:3}m | "
        info_text += f"Porast vode: {elevation_diff:2}m | "
        info_text += f"Utjecaj: {'KRITIČAN' if elevation_diff > 40 else 'VISOK' if elevation_diff > 30 else 'UMJEREN'}\n"

    ax.text(-3.8, 47.5, info_text,
            transform=ccrs.PlateCarree(),
            fontsize=9,
            family='monospace',
            bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.9),
            verticalalignment='top',
            zorder=10)

    # Title
    plt.title('Karta poplave - Sjeverna Njemačka\nRazina vode: Nadmorska visina Hannovera (55m)',
              fontsize=16, fontweight='bold', pad=20)

    # Legend
    ax.legend(handles=legend_elements, loc='lower left',
             fontsize=11, framealpha=0.95)

    plt.tight_layout()
    plt.savefig('/home/user/Flood/flood_map.png', dpi=300, bbox_inches='tight')
    print("✓ Mapa poplave je kreirana: /home/user/Flood/flood_map.png")

    return fig, ax

def create_detailed_elevation_analysis():
    """Create detailed elevation and water level analysis"""

    fig, ((ax1, ax2), (ax3, ax4)) = plt.subplots(2, 2, figsize=(16, 12))

    # 1. Water level impact by country
    regions_list = list(regions.keys())
    elevations = [regions[r]['elevation'] for r in regions_list]
    water_rise = [HANNOVER_ELEVATION - regions[r]['elevation'] for r in regions_list]

    colors_list = [regions[r]['color'] for r in regions_list]

    ax1.bar(regions_list, water_rise, color=colors_list, alpha=0.7, edgecolor='black', linewidth=2)
    ax1.axhline(y=0, color='red', linestyle='--', linewidth=2, label='Kritična linija')
    ax1.set_ylabel('Porast vode (m)', fontsize=12, fontweight='bold')
    ax1.set_title('Porast vode po državama (od Hannover razine)', fontsize=13, fontweight='bold')
    ax1.grid(True, alpha=0.3)
    ax1.tick_params(axis='x', rotation=45)
    ax1.legend()

    # 2. Current elevations comparison
    ax2.barh(regions_list, elevations, color=colors_list, alpha=0.7, edgecolor='black', linewidth=2)
    ax2.axvline(x=HANNOVER_ELEVATION, color='red', linestyle='--', linewidth=2.5,
               label=f'Hannover ({HANNOVER_ELEVATION}m)')
    ax2.set_xlabel('Nadmorska visina (m)', fontsize=12, fontweight='bold')
    ax2.set_title('Trenutne referentne nadmorske visine', fontsize=13, fontweight='bold')
    ax2.legend()
    ax2.grid(True, alpha=0.3, axis='x')

    # 3. Impact severity
    severity_labels = []
    severity_values = []
    severity_colors = []

    for region in regions_list:
        rise = HANNOVER_ELEVATION - regions[region]['elevation']
        severity_labels.append(region)
        severity_values.append(rise)

        if rise > 40:
            severity_colors.append('#D32F2F')  # Crvena - kritično
        elif rise > 30:
            severity_colors.append('#F57C00')  # Narančasta - visoko
        elif rise > 20:
            severity_colors.append('#FBC02D')  # Žuta - umjereno
        else:
            severity_colors.append('#AFB42B')  # Sivo-zelena - nisko

    ax3.bar(severity_labels, severity_values, color=severity_colors, alpha=0.8, edgecolor='black', linewidth=2)
    ax3.set_ylabel('Porast vode (m)', fontsize=12, fontweight='bold')
    ax3.set_title('Stupanj rizika od poplava', fontsize=13, fontweight='bold')
    ax3.tick_params(axis='x', rotation=45)
    ax3.grid(True, alpha=0.3, axis='y')

    # Add risk legend
    from matplotlib.patches import Patch
    risk_legend = [
        Patch(facecolor='#D32F2F', alpha=0.8, label='Kritično (>40m)'),
        Patch(facecolor='#F57C00', alpha=0.8, label='Visoko (30-40m)'),
        Patch(facecolor='#FBC02D', alpha=0.8, label='Umjereno (20-30m)'),
        Patch(facecolor='#AFB42B', alpha=0.8, label='Nisko (<20m)'),
    ]
    ax3.legend(handles=risk_legend, loc='upper right')

    # 4. Map with marked regions and cities
    ax4.axis('off')
    map_text = "ANALIZA RIZIKA OD POPLAVA I STATUS GRADOVA\n"
    map_text += "=" * 70 + "\n\n"
    map_text += "Referentna razina vode: HANNOVER (55m nad morem)\n\n"

    map_text += "KRITIČNA PODRUČJA (Porast vode > 40m):\n"
    critical = [r for r in regions_list if HANNOVER_ELEVATION - regions[r]['elevation'] > 40]
    for region in critical:
        rise = HANNOVER_ELEVATION - regions[region]['elevation']
        map_text += f"  • {region}: +{rise}m - Ekstremno rizično!\n"

    map_text += "\nVISOKO RIZIČNA PODRUČJA (30-40m):\n"
    high = [r for r in regions_list if 30 <= HANNOVER_ELEVATION - regions[r]['elevation'] <= 40]
    for region in high:
        rise = HANNOVER_ELEVATION - regions[region]['elevation']
        map_text += f"  • {region}: +{rise}m - Važna mjera zaštite\n"

    map_text += "\nUMJERENA RIZIČNA PODRUČJA (20-30m):\n"
    moderate = [r for r in regions_list if 20 <= HANNOVER_ELEVATION - regions[r]['elevation'] < 30]
    for region in moderate:
        rise = HANNOVER_ELEVATION - regions[region]['elevation']
        map_text += f"  • {region}: +{rise}m - Pojačan monitoring\n"

    map_text += "\nNISKO RIZIČNA PODRUČJA (<20m):\n"
    low = [r for r in regions_list if HANNOVER_ELEVATION - regions[r]['elevation'] < 20]
    for region in low:
        rise = HANNOVER_ELEVATION - regions[region]['elevation']
        map_text += f"  • {region}: +{rise}m - Opasnost minimalna\n"

    # City status
    map_text += "\n" + "=" * 70 + "\nSTATUS GRADOVA:\n"
    flooded_cities = []
    safe_cities = []

    for city, (lon, lat, elevation) in major_cities.items():
        water_rise = HANNOVER_ELEVATION - elevation
        if water_rise > 0:
            flooded_cities.append((city, water_rise, elevation))
        else:
            safe_cities.append((city, water_rise, elevation))

    map_text += "\n🚨 BITI ĆE POPLAVLJEN:\n"
    for city, rise, elev in sorted(flooded_cities, key=lambda x: x[1], reverse=True):
        map_text += f"  • {city:15} - Porast vode: +{rise:2.0f}m (Nadmorska v.: {elev}m)\n"

    map_text += "\n✓ SIGURAN:\n"
    for city, rise, elev in sorted(safe_cities, key=lambda x: x[1], reverse=True):
        map_text += f"  • {city:15} - Razlika: {abs(rise):2.0f}m (Nadmorska v.: {elev}m)\n"

    ax4.text(0.05, 0.95, map_text,
            transform=ax4.transAxes,
            fontsize=10,
            family='monospace',
            verticalalignment='top',
            bbox=dict(boxstyle='round', facecolor='lightyellow', alpha=0.95, pad=1),
            zorder=10)

    plt.suptitle('Detaljne analize rizika od poplava - Severna Njemačka i susjedne zemlje',
                 fontsize=15, fontweight='bold', y=0.995)

    plt.tight_layout()
    plt.savefig('/home/user/Flood/flood_analysis.png', dpi=300, bbox_inches='tight')
    print("✓ Analiza rizika je kreirana: /home/user/Flood/flood_analysis.png")

    return fig

if __name__ == '__main__':
    print("Kreiram mapu poplava za sjevernu Njemačku...\n")

    try:
        create_flood_map()
        print("\nKreiram detaljnu analizu rizika...\n")
        create_detailed_elevation_analysis()

        print("\n" + "="*70)
        print("SAŽETAK REZULTATA")
        print("="*70)
        print(f"\nReferentna razina vode: HANNOVER ({HANNOVER_ELEVATION}m)")
        print(f"Lokacija Hannovera: {HANNOVER_COORDS[0]}°E, {HANNOVER_COORDS[1]}°N\n")

        print("Izvezene datoteke:")
        print("  1. flood_map.png - Kartografska vizualizacija poplave")
        print("  2. flood_analysis.png - Detaljne analize i grafika\n")

    except Exception as e:
        print(f"Greška: {e}")
        import traceback
        traceback.print_exc()
