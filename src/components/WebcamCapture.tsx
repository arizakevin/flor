import { RefObject, useState, useEffect } from "react";
import Webcam from "react-webcam";
import { Button } from "@/components/ui/button";
import { Camera, GripHorizontal, CornerRightDown } from "lucide-react";
import { useTranslation } from "react-i18next";

interface WebcamCaptureProps {
  webcamRef: RefObject<Webcam>;
  isCameraReady: boolean;
  requestCameraPermission: () => void;
}

export default function WebcamCapture({
  webcamRef,
  isCameraReady,
  requestCameraPermission
}: WebcamCaptureProps) {
  const { t } = useTranslation();
  const [position, setPosition] = useState({ right: 20, bottom: 20 });
  const [isDragging, setIsDragging] = useState(false);
  
  // Load position from localStorage on component mount
  useEffect(() => {
    try {
      const savedPosition = localStorage.getItem('webcamPosition');
      if (savedPosition) {
        setPosition(JSON.parse(savedPosition));
      }
    } catch (error) {
      console.error("Failed to load webcam position", error);
    }
  }, []);
  
  // Save position to localStorage when it changes
  useEffect(() => {
    try {
      localStorage.setItem('webcamPosition', JSON.stringify(position));
    } catch (error) {
      console.error("Failed to save webcam position", error);
    }
  }, [position]);

  // Drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    
    setIsDragging(true);
    
    // Calculate the offset of the mouse from the corner of the webcam element
    const webcamRect = e.currentTarget.getBoundingClientRect();
    const offsetX = e.clientX - webcamRect.left;
    const offsetY = e.clientY - webcamRect.top;
    
    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDragging) return;
      
      // Calculate new position based on mouse position minus the offset
      const newLeft = moveEvent.clientX - offsetX;
      const newTop = moveEvent.clientY - offsetY;
      
      // Get window dimensions
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;
      
      // Set boundaries to keep webcam within viewport
      const maxLeft = windowWidth - webcamRect.width;
      const maxTop = windowHeight - webcamRect.height;
      
      // Calculate position in terms of right and bottom
      const right = Math.max(0, windowWidth - (newLeft + webcamRect.width));
      const bottom = Math.max(0, windowHeight - (newTop + webcamRect.height));
      
      // Update position
      setPosition({ right, bottom });
    };
    
    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    // Add event listeners to document to track mouse even outside the component
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    
    e.preventDefault(); // Prevent text selection during drag
  };
  
  // Reset to default position
  const handleResetPosition = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent drag starting
    setPosition({ right: 20, bottom: 20 });
  };

  return (
    <div 
      className="fixed z-10 rounded-xl overflow-hidden bg-muted shadow-lg w-48 h-36 flex flex-col"
      style={{ 
        right: `${position.right}px`, 
        bottom: `${position.bottom}px`,
        cursor: isDragging ? 'grabbing' : 'grab',
        transition: isDragging ? 'none' : 'all 0.2s ease'
      }}
      onMouseDown={handleMouseDown}
    >
      {/* Drag handle */}
      <div className="bg-muted-foreground/20 p-1 flex justify-between items-center px-2">
        <GripHorizontal size={16} className="text-muted-foreground" />
        <div 
          className="text-xs text-muted-foreground hover:text-primary cursor-pointer flex items-center gap-1"
          onClick={handleResetPosition}
          title={t('camera.reset')}
        >
          <CornerRightDown size={12} />
          {t('camera.reset')}
        </div>
      </div>
      
      <div className="flex-1 flex items-center justify-center">
        {isCameraReady ? (
          <Webcam
            audio={false}
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            videoConstraints={{
              width: 640,
              height: 480,
              facingMode: "user"
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="text-center p-2">
            <Camera className="text-muted-foreground mx-auto mb-1" size={24} />
            <p className="text-muted-foreground text-xs">{t('camera.feed')}</p>
          </div>
        )}
        
        {/* Permission overlay */}
        {!isCameraReady && (
          <div className="absolute inset-0 bg-foreground/80 flex flex-col items-center justify-center p-2">
            <Camera className="text-white mx-auto mb-2" size={24} />
            <p className="text-white text-xs mb-2">{t('camera.needed')}</p>
            <Button 
              className="bg-primary hover:bg-primary/90 text-white px-3 py-1 rounded-full font-semibold shadow-lg transition-all text-xs"
              onClick={requestCameraPermission}
              size="sm"
            >
              {t('camera.allow')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
