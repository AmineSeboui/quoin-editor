import { ArrowLeft, ArrowRight } from '../../icons';
import type { IconProps } from '../../icons/Icon';

// The previous column is on the right of a right-to-left page, so the arrows turn round with it.
export const PreviousColumn = (props: IconProps) => <ArrowLeft data-quoin-mirrored="" {...props} />;
export const NextColumn = (props: IconProps) => <ArrowRight data-quoin-mirrored="" {...props} />;
