import React from 'react';
import { Star } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

interface FavoriteStarProps {
  isFavorite: boolean;
  projectName: string;
  onToggle: () => void;
  tabIndex?: number;
}

export const FavoriteStar: React.FC<FavoriteStarProps> = ({ isFavorite, projectName, onToggle, tabIndex }) => {
  const { t } = useI18n();
  const label = isFavorite ? t.projectPicker.removeFavorite : t.projectPicker.addFavorite;

  return (
    <button
      type="button"
      className="favorite-star"
      tabIndex={tabIndex}
      aria-pressed={isFavorite}
      aria-label={`${label}: ${projectName}`}
      title={label}
      // Rows around the star react to clicks and double clicks themselves
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <Star size={17} strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
};
